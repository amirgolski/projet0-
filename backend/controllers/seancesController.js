const { pool } = require('../config/db');
const fs = require('fs');
const path = require('path');

// GET /api/seances  (toutes les séances du médecin)
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.*, 
              p.nom AS patient_nom, p.prenom AS patient_prenom,
              rv.date_rdv, rv.heure AS heure_rdv
       FROM seances s
       JOIN patients p ON s.patient_id = p.id
       JOIN rendez_vous rv ON s.rendez_vous_id = rv.id
       WHERE s.medecin_id = ?
       ORDER BY s.date_seance DESC`,
      [req.medecin.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// GET /api/seances/patient/:patientId  (historique d'un patient)
const getByPatient = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.*,
              p.nom AS patient_nom, p.prenom AS patient_prenom,
              rv.date_rdv, rv.heure AS heure_rdv
       FROM seances s
       JOIN patients p ON s.patient_id = p.id
       JOIN rendez_vous rv ON s.rendez_vous_id = rv.id
       WHERE s.patient_id = ? AND s.medecin_id = ?
       ORDER BY s.date_seance DESC`,
      [req.params.patientId, req.medecin.id]
    );

    // Read CSV for each row
    for (let row of rows) {
      if (row.historique_parametres) {
        try {
          const parsed = typeof row.historique_parametres === 'string' ? JSON.parse(row.historique_parametres) : row.historique_parametres;
          if (parsed && parsed.csvPath && fs.existsSync(parsed.csvPath)) {
            const csvData = fs.readFileSync(parsed.csvPath, 'utf8');
            const lines = csvData.split('\n').filter(l => l.trim().length > 0);
            const metrics = [];
            for (let i = 1; i < lines.length; i++) {
              const vals = lines[i].split(',');
              if (vals.length >= 6) {
                metrics.push({
                  time: Number(vals[0]),
                  timestamp: Number(vals[1]),
                  bpm: Number(vals[2]),
                  rmssd: Number(vals[3]),
                  hf: Number(vals[4]),
                  stressScore: Number(vals[5])
                });
              }
            }
            row.historique_parametres = { metrics, rawCurves: [] };
          } else {
            row.historique_parametres = parsed || { metrics: [], rawCurves: [] };
          }
        } catch(e) {
          row.historique_parametres = { metrics: [], rawCurves: [] };
        }
      }
    }

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// GET /api/seances/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.*, p.nom AS patient_nom, p.prenom AS patient_prenom
       FROM seances s JOIN patients p ON s.patient_id = p.id
       WHERE s.id = ? AND s.medecin_id = ?`,
      [req.params.id, req.medecin.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Séance introuvable.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// POST /api/seances  (sauvegarder une séance - appelé depuis SessionView)
const create = async (req, res) => {
  const {
    rendez_vous_id,
    patient_id,
    duree_seance,
    historique_parametres
  } = req.body;

  if (!rendez_vous_id || !patient_id) {
    return res.status(400).json({ error: 'rendez_vous_id et patient_id sont requis.' });
  }

  try {
    // Verify rendez-vous belongs to doctor
    const [rdvCheck] = await pool.query(
      'SELECT id, patient_id FROM rendez_vous WHERE id = ? AND medecin_id = ?',
      [rendez_vous_id, req.medecin.id]
    );
    if (rdvCheck.length === 0) {
      return res.status(404).json({ error: 'Rendez-vous introuvable.' });
    }

    // Get patient info for folder naming
    const [patientRows] = await pool.query('SELECT nom, prenom FROM patients WHERE id = ?', [patient_id]);
    const { nom, prenom } = patientRows[0] || { nom: 'Inconnu', prenom: 'Inconnu' };

    // Create CSV logic
    let storedParam = null;
    if (historique_parametres) {
      try {
        const folderName = `${nom}_${prenom}`.replace(/[^a-z0-9_-]/gi, '_');
        const patientDir = path.join('C:\\Users\\amir\\Patients', folderName);
        if (!fs.existsSync(patientDir)) {
          fs.mkdirSync(patientDir, { recursive: true });
        }

        let csvContent = "time,timestamp,bpm,rmssd,hf,stressScore\n";
        if (historique_parametres.metrics) {
          csvContent += historique_parametres.metrics.map(m => 
            `${m.time || 0},${m.timestamp || 0},${m.bpm || 0},${m.rmssd || 0},${m.hf || 0},${m.stressScore || 0}`
          ).join("\n");
        }

        const d = new Date();
        const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}_${String(d.getHours()).padStart(2,'0')}-${String(d.getMinutes()).padStart(2,'0')}-${String(d.getSeconds()).padStart(2,'0')}`;
        const csvPath = path.join(patientDir, `seance_${dateStr}.csv`);
        fs.writeFileSync(csvPath, csvContent);
        
        storedParam = JSON.stringify({ csvPath });
      } catch (err) {
        console.error("Erreur ecriture CSV:", err);
        storedParam = JSON.stringify(historique_parametres); // fallback
      }
    }

    const [result] = await pool.query(
      `INSERT INTO seances (
         rendez_vous_id, patient_id, medecin_id, duree_seance,
         historique_parametres
       ) VALUES (?, ?, ?, ?, ?)`,
      [
        rendez_vous_id, patient_id, req.medecin.id,
        duree_seance || null,
        storedParam
      ]
    );

    // Mettre à jour le RDV en "completed" et la dernière visite du patient
    await pool.query(
      "UPDATE rendez_vous SET statut='completed', updated_at=NOW() WHERE id=?",
      [rendez_vous_id]
    );
    await pool.query(
      'UPDATE patients SET derniere_visite=CURDATE(), updated_at=NOW() WHERE id=?',
      [patient_id]
    );

    const [newRow] = await pool.query('SELECT * FROM seances WHERE id = ?', [result.insertId]);
    res.status(201).json(newRow[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// DELETE /api/seances/:id
const remove = async (req, res) => {
  try {
    const [check] = await pool.query(
      'SELECT id FROM seances WHERE id = ? AND medecin_id = ?',
      [req.params.id, req.medecin.id]
    );
    if (check.length === 0) return res.status(404).json({ error: 'Séance introuvable.' });
    await pool.query('DELETE FROM seances WHERE id = ?', [req.params.id]);
    res.json({ message: 'Séance supprimée.' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};

module.exports = { getAll, getByPatient, getOne, create, remove };
