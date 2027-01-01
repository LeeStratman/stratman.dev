// A double pendulum: two 1 m arms, two 1 kg bobs, no friction. Deterministic,
// yet chaotic — the About page runs two of them, one started a hair further
// out, and lets visitors watch the tiny difference blow up.

export interface PendulumState {
  /** Arm angles from straight down, in radians (counter-clockwise positive). */
  theta1: number
  theta2: number
  /** Angular velocities, in radians per second. */
  omega1: number
  omega2: number
}

const G = 9.81
const ARM = 1
const MASS = 1

/** How much further out the twin's first arm starts. Shown on the About page. */
export const TWIN_OFFSET_DEG = 0.001

export const TWIN_SOURCE = `
// Same physics, same moment.
// One starts ${TWIN_OFFSET_DEG}° further out.
const a = pendulum(angle)
const b = pendulum(angle + ${TWIN_OFFSET_DEG})
`

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** A pendulum at rest at the given arm angles (degrees). */
export function pendulum(angle1Deg: number, angle2Deg = angle1Deg): PendulumState {
  return { theta1: toRadians(angle1Deg), theta2: toRadians(angle2Deg), omega1: 0, omega2: 0 }
}

/** The same pendulum with its first arm nudged by TWIN_OFFSET_DEG. */
export function twinOf(state: PendulumState): PendulumState {
  return { ...state, theta1: state.theta1 + toRadians(TWIN_OFFSET_DEG) }
}

/** Angular accelerations from the equations of motion (equal arms and masses). */
export function accelerations({ theta1, theta2, omega1, omega2 }: PendulumState): [number, number] {
  const delta = theta1 - theta2
  const denominator = 3 * MASS - MASS * Math.cos(2 * delta)
  const alpha1 =
    (-G * 3 * MASS * Math.sin(theta1) -
      MASS * G * Math.sin(theta1 - 2 * theta2) -
      2 * Math.sin(delta) * MASS * (omega2 ** 2 * ARM + omega1 ** 2 * ARM * Math.cos(delta))) /
    (ARM * denominator)
  const alpha2 =
    (2 *
      Math.sin(delta) *
      (omega1 ** 2 * ARM * 2 * MASS + G * 2 * MASS * Math.cos(theta1) + omega2 ** 2 * ARM * MASS * Math.cos(delta))) /
    (ARM * denominator)
  return [alpha1, alpha2]
}

function derivative(state: PendulumState): PendulumState {
  const [alpha1, alpha2] = accelerations(state)
  return { theta1: state.omega1, theta2: state.omega2, omega1: alpha1, omega2: alpha2 }
}

function offset(state: PendulumState, rate: PendulumState, dt: number): PendulumState {
  return {
    theta1: state.theta1 + rate.theta1 * dt,
    theta2: state.theta2 + rate.theta2 * dt,
    omega1: state.omega1 + rate.omega1 * dt,
    omega2: state.omega2 + rate.omega2 * dt,
  }
}

/** Advance by dt seconds with fourth-order Runge–Kutta. */
export function stepPendulum(state: PendulumState, dt: number): PendulumState {
  const k1 = derivative(state)
  const k2 = derivative(offset(state, k1, dt / 2))
  const k3 = derivative(offset(state, k2, dt / 2))
  const k4 = derivative(offset(state, k3, dt))
  const blend = (key: keyof PendulumState) =>
    state[key] + (dt / 6) * (k1[key] + 2 * k2[key] + 2 * k3[key] + k4[key])
  return { theta1: blend("theta1"), theta2: blend("theta2"), omega1: blend("omega1"), omega2: blend("omega2") }
}

/** Total mechanical energy, zero with both bobs hanging at the pivot's height. */
export function energy({ theta1, theta2, omega1, omega2 }: PendulumState): number {
  const kinetic =
    0.5 * MASS * ARM ** 2 * omega1 ** 2 +
    0.5 * MASS * (ARM ** 2 * omega1 ** 2 + ARM ** 2 * omega2 ** 2 + 2 * ARM ** 2 * omega1 * omega2 * Math.cos(theta1 - theta2))
  const potential = -MASS * G * ARM * Math.cos(theta1) - MASS * G * (ARM * Math.cos(theta1) + ARM * Math.cos(theta2))
  return kinetic + potential
}

/** Bob positions relative to the pivot, with y pointing down, for an arm drawn `armLength` long. */
export function bobPositions(state: PendulumState, armLength: number) {
  const x1 = armLength * Math.sin(state.theta1)
  const y1 = armLength * Math.cos(state.theta1)
  return { x1, y1, x2: x1 + armLength * Math.sin(state.theta2), y2: y1 + armLength * Math.cos(state.theta2) }
}

/** The smaller angle between two angles, in degrees (0–180). */
export function degreesApart(a: number, b: number): number {
  const turn = 2 * Math.PI
  const difference = (((a - b) % turn) + turn) % turn
  return (Math.min(difference, turn - difference) * 180) / Math.PI
}
