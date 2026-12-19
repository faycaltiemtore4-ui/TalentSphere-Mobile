import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  getRemunModeMeta,
  computeHoraireMetrics,
  resolveEmployeePayroll,
  parseWorkedHoursValue,
  isIsoDateHoliday,
  isIsoDateWorkday,
} from '../src/utils/payrollCalc';

describe('formatCurrency', () => {
  it('formate avec séparateur milliers et devise', () => {
    expect(formatCurrency(1500)).toBe('1 500 FCFA');
    expect(formatCurrency(1250000, 'EUR')).toBe('1 250 000 EUR');
  });

  it('gère les négatifs, arrondis et valeurs invalides', () => {
    expect(formatCurrency(-2500)).toBe('−2 500 FCFA');
    expect(formatCurrency(1499.6)).toBe('1 500 FCFA');
    expect(formatCurrency('invalide')).toBe('0 FCFA');
  });
});

describe('computeHoraireMetrics', () => {
  it('valeurs par défaut sans horaire', () => {
    const m = computeHoraireMetrics(null);
    expect(m.dailyHours).toBe(8);
    expect(m.weeklyHours).toBe(40);
    expect(m.toleranceMin).toBe(15);
    expect(m.workDaysPerWeek).toBe(5);
  });

  it('journée avec pause déduite', () => {
    const m = computeHoraireMetrics({
      heure_debut: '08:00',
      heure_fin: '17:00',
      pause_debut: '12:00',
      pause_fin: '13:00',
    });
    expect(m.dailyHours).toBe(8); // 9h - 1h de pause
    expect(m.weeklyHours).toBe(40);
    expect(m.monthlyHours).toBe(173.33);
  });

  it('nuit complète (22h → 06h)', () => {
    const m = computeHoraireMetrics({ heure_debut: '22:00', heure_fin: '06:00' });
    expect(m.dailyHours).toBe(8);
  });

  it('jours ouvrés personnalisés', () => {
    const m = computeHoraireMetrics({
      heure_debut: '08:00',
      heure_fin: '12:00',
      jours_semaine: '1,2,3,4',
    });
    expect(m.dailyHours).toBe(4);
    expect(m.workDaysPerWeek).toBe(4);
    expect(m.weeklyHours).toBe(16);
    expect(m.workDayNums.has('5')).toBe(false);
  });
});

describe('resolveEmployeePayroll', () => {
  it('mensuel : taux horaire = salaire / heures mensuelles', () => {
    const p = resolveEmployeePayroll(
      { type_remuneration: 'mensuel', salaire_base: 173330, devise: 'FCFA' },
      null,
      null
    );
    expect(p.hourlyRate).toBeCloseTo(1000, 1); // 173330 / 173.33 h mensuelles
    expect(p.dailyRate).toBeCloseTo(p.hourlyRate * 8, 5);
    expect(p.devise).toBe('FCFA');
  });

  it('horaire : taux horaire = salaire de base', () => {
    const p = resolveEmployeePayroll({ type_remuneration: 'horaire', salaire_base: 2500 });
    expect(p.hourlyRate).toBe(2500);
    expect(p.minuteRate).toBeCloseTo(2500 / 60, 5);
  });

  it('tâche : seul le taux par tâche est calculé', () => {
    const p = resolveEmployeePayroll({ type_remuneration: 'tache', salaire_base: 500 });
    expect(p.taskRate).toBe(500);
    expect(p.hourlyRate).toBe(0);
  });

  it('repli sur la paie locale si absent de l’employé', () => {
    const p = resolveEmployeePayroll(
      {},
      { type_remuneration: 'hebdomadaire', salaire_base: 100000 },
      null
    );
    expect(p.mode).toBe('hebdomadaire');
    expect(p.salaireBase).toBe(100000);
    expect(p.hourlyRate).toBeCloseTo(2500, 5); // 100000 / 40h
  });
});

describe('parseWorkedHoursValue', () => {
  it('minutes → heures', () => {
    expect(parseWorkedHoursValue({ temps_travaille_min: 450 })).toBe(7.5);
  });

  it('format 7h30 → heures décimales', () => {
    expect(parseWorkedHoursValue({ heures_travaillees: '7h30' })).toBe(7.5);
    expect(parseWorkedHoursValue({ heures_travaillees: '8h00' })).toBe(8);
  });

  it('valeur invalide = 0', () => {
    expect(parseWorkedHoursValue({})).toBe(0);
    expect(parseWorkedHoursValue({ heures_travaillees: 'abc' })).toBe(0);
  });
});

describe('jour férié / jour ouvré', () => {
  it('isIsoDateHoliday avec Set ou tableau', () => {
    expect(isIsoDateHoliday('2026-12-25', new Set(['2026-12-25']))).toBe(true);
    expect(isIsoDateHoliday('2026-12-25', ['2026-01-01'])).toBe(false);
    expect(isIsoDateHoliday('', new Set())).toBe(false);
  });

  it('isIsoDateWorkday : lundi = ouvré, samedi = non ouvré (semaine 1-5)', () => {
    const m = computeHoraireMetrics(null);
    expect(isIsoDateWorkday('2026-12-21', m)).toBe(true); // lundi
    expect(isIsoDateWorkday('2026-12-19', m)).toBe(false); // samedi
  });
});

describe('getRemunModeMeta', () => {
  it('retrouve les modes et rejette les inconnus', () => {
    expect(getRemunModeMeta('mensuel')?.label).toBe('Par mois');
    expect(getRemunModeMeta('inconnu')).toBeNull();
  });
});