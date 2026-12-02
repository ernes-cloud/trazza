import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest';

/**
 * ADMIN-USERS-TIMEOUT · presupuesto de tiempo por petición.
 * `server/lib/deadline.js` aún no existe: se importa en `beforeAll` para que la
 * suite se recolecte y cada escenario falle por su motivo, no por un import.
 */
let deadline;
beforeAll(async () => {
  try { deadline = await import('./deadline.js'); } catch { deadline = {}; }
});

afterEach(() => { vi.useRealTimers(); });

const never = () => new Promise(() => {});

describe('deadline', () => {
  it('E1: guard devuelve el valor de la promesa y no deja temporizadores activos', async () => {
    vi.useFakeTimers();
    const d = deadline.createDeadline(1000);
    const p = d.guard(new Promise((resolve) => setTimeout(() => resolve('ok'), 200)));
    await vi.advanceTimersByTimeAsync(200);
    await expect(p).resolves.toBe('ok');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('E2: al agotarse rechaza con DeadlineError (code upstream_timeout, budgetMs) y llama a onExpire una vez', async () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    const d = deadline.createDeadline(1000);
    const p = d.guard(never(), onExpire);
    const rejected = expect(p).rejects.toMatchObject({
      name: 'DeadlineError',
      code: 'upstream_timeout',
      budgetMs: 1000,
    });
    await vi.advanceTimersByTimeAsync(1000);
    await rejected;
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(new deadline.DeadlineError(1000)).toBeInstanceOf(Error);
  });

  it('E3: con el presupuesto ya agotado rechaza al momento y expired() es true', async () => {
    let now = 0;
    const d = deadline.createDeadline(1000, () => now);
    now = 5000; // el reloj salta más allá del presupuesto
    expect(d.remaining()).toBe(0);
    expect(d.expired()).toBe(true);
    await expect(d.guard(never())).rejects.toMatchObject({ code: 'upstream_timeout' });
  });

  it('E4: una promesa que resuelve antes no deja ni un temporizador', async () => {
    vi.useFakeTimers();
    const d = deadline.createDeadline(1000);
    await expect(d.guard(Promise.resolve(42))).resolves.toBe(42);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('remainingBudget', () => {
  it('descuenta lo ya gastado en requireAdmin y nunca baja de 0', () => {
    const { remainingBudget } = deadline;
    // Sobre un presupuesto global de 10 s.
    expect(remainingBudget({ adminUsedMs: 0 }, 10_000)).toBe(10_000);
    expect(remainingBudget({ adminUsedMs: 9500 }, 10_000)).toBe(500);
    expect(remainingBudget({ adminUsedMs: 12_000 }, 10_000)).toBe(0);
  });

  it('sin contabilidad (req sin adminUsedMs) devuelve el presupuesto entero', () => {
    const { remainingBudget } = deadline;
    expect(remainingBudget({}, 10_000)).toBe(10_000);
    expect(remainingBudget(undefined, 10_000)).toBe(10_000);
    expect(remainingBudget({ adminUsedMs: 'no-es-numero' }, 10_000)).toBe(10_000);
  });
});
