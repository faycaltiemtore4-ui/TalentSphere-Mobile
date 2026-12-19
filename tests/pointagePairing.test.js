import { describe, it, expect } from 'vitest';
import {
  getPointageRawDate,
  parsePointageDate,
  formatIsoDateLocal,
  formatTimeSeconds,
  formatDurationMinutes,
  isPtRetard,
  pairPointagesIntoSessions,
  sortPairedSessions,
} from '../src/utils/pointagePairing';

describe('formatDurationMinutes', () => {
  it('durées inférieures à une heure', () => {
    expect(formatDurationMinutes('2026-12-19T08:00:00', '2026-12-19T08:30:00')).toBe('30 min');
  });

  it('durées avec heures et minutes', () => {
    expect(formatDurationMinutes('2026-12-19T08:00:00', '2026-12-19T16:30:00')).toBe('8h30');
    expect(formatDurationMinutes('2026-12-19T08:00:00', '2026-12-19T09:00:00')).toBe('1h00');
  });

  it('inversions ou données invalides = chaîne vide', () => {
    expect(formatDurationMinutes('2026-12-19T16:00:00', '2026-12-19T08:00:00')).toBe('');
    expect(formatDurationMinutes(null, '2026-12-19T08:00:00')).toBe('');
  });
});

describe('isPtRetard', () => {
  it('détecte les 3 formes du retard', () => {
    expect(isPtRetard({ statut_presence: 'retard' })).toBe(true);
    expect(isPtRetard({ en_retard: true })).toBe(true);
    expect(isPtRetard({ retard_minutes: '12' })).toBe(true);
    expect(isPtRetard({ retard_minutes: 0 })).toBe(false);
    expect(isPtRetard({})).toBe(false);
  });
});

describe('getPointageRawDate / formatage', () => {
  it('extrait la première date disponible', () => {
    expect(getPointageRawDate({ date: 'A' })).toBe('A');
    expect(getPointageRawDate({ date_heure: 'B' })).toBe('B');
    expect(getPointageRawDate({})).toBe('');
  });

  it('parse une date invalide en null', () => {
    expect(parsePointageDate('pas-une-date')).toBeNull();
    expect(parsePointageDate(null)).toBeNull();
  });

  it('format heure en HH:MM:SS', () => {
    expect(formatTimeSeconds('2026-12-19T08:05:09')).toBe('08:05:09');
    expect(formatTimeSeconds(null)).toBe('—');
  });
});

describe('pairPointagesIntoSessions — appairage entrée/sortie', () => {
  const entree = {
    id: 1,
    employe_id: 7,
    employe_prenom: 'Awa',
    employe_nom: 'DIALLO',
    type_pointage: 'entree',
    date: '2026-12-19T08:00:00',
    methode: 'biometrie',
  };
  const sortie = {
    id: 2,
    employe_id: 7,
    employe_prenom: 'Awa',
    employe_nom: 'DIALLO',
    type_pointage: 'sortie',
    date: '2026-12-19T16:30:00',
    methode: 'biometrie',
  };

  it('apparie une entrée et une sortie en une seule session', () => {
    const sessions = pairPointagesIntoSessions([entree, sortie]);
    expect(sessions).toHaveLength(1);
    const s = sessions[0];
    expect(s.empName).toBe('Awa DIALLO');
    expect(s.entreeTime).toBe('08:00:00');
    expect(s.sortieTime).toBe('16:30:00');
    expect(s.durationLabel).toBe('8h30');
    expect(s.rejected).toBe(false);
    expect(s.totalPassagesDay).toBe(1);
  });

  it('sortie seule = session sans entrée', () => {
    const sessions = pairPointagesIntoSessions([sortie]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].entreePt).toBeNull();
    expect(sessions[0].sortiePt).not.toBeNull();
  });

  it('pointages refusés = lignes rejetées isolées', () => {
    const refuse = { ...entree, id: 3, resultat: 'refuse', type_pointage: 'entree', date: '2026-12-19T09:00:00' };
    const sessions = pairPointagesIntoSessions([entree, refuse]);
    expect(sessions).toHaveLength(2);
    const rej = sessions.find((s) => s.rejected);
    expect(rej.resultat).toBe('refuse');
    // la session valide reste appairable malgré le rejet inséré entre-temps
    expect(sessions.filter((s) => !s.rejected)).toHaveLength(1);
  });

  it('jours différents = sessions séparées', () => {
    const autreJour = { ...entree, id: 4, date: '2026-12-20T08:00:00' };
    const sessions = pairPointagesIntoSessions([entree, sortie, autreJour]);
    expect(sessions).toHaveLength(2);
    const jours = new Set(sessions.map((s) => s.dateKey));
    expect(jours.size).toBe(2);
  });

  it('employés distincts ne sont jamais appairés ensemble', () => {
    const autreEmp = { ...entree, id: 5, employe_id: 8 };
    const sessions = pairPointagesIntoSessions([entree, autreEmp]);
    expect(sessions).toHaveLength(2);
  });
});

describe('sortPairedSessions', () => {
  const sessions = [
    { dateKey: '2026-12-20', sortTs: 2, empName: 'Zo', entreeTs: 2, sortieTs: 0 },
    { dateKey: '2026-12-19', sortTs: 1, empName: 'Ada', entreeTs: 1, sortieTs: 0 },
  ];

  it('tri par date décroissant (défaut)', () => {
    const sorted = sortPairedSessions(sessions);
    expect(sorted[0].dateKey).toBe('2026-12-20');
  });

  it('tri par date croissant', () => {
    const sorted = sortPairedSessions(sessions, 'date', 'asc');
    expect(sorted[0].dateKey).toBe('2026-12-19');
  });

  it('tri par nom employé', () => {
    const sorted = sortPairedSessions(sessions, 'emp', 'asc');
    expect(sorted[0].empName).toBe('Ada');
  });

  it('ne mute pas le tableau initial', () => {
    const original = [sessions[0], sessions[1]];
    sortPairedSessions(original);
    expect(original[0].dateKey).toBe('2026-12-20');
  });
});