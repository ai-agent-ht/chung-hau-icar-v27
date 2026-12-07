// physics.js — GTA 6-Style Weighted AWD Off-Road Vehicle Physics & Suspension
import * as THREE from 'three';

export class GTAOffroadVehiclePhysics {
  constructor(carModel, worldQuery) {
    this.car = carModel;
    this.world = worldQuery;

    // Position & Orientation in 3D world meters (Forward = +Z at heading 0)
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.heading = 0; // radians, 0 = +Z (North), rotates around Y
    this.yawRate = 0;

    // Chassis dynamics (weight transfer & suspension)
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.pitchVel = 0;
    this.rollVel = 0;
    this.verticalOffset = 0;
    this.verticalVel = 0;

    // Wheel states
    this.steerAngle = 0;
    this.wheelSpin = 0;
    this.wheelCompression = [0, 0, 0, 0];
    this.isDrifting = false;
    this.slipAngle = 0;
    this.surfaceType = 'asphalt';
    this.roadGrade = 0;

    // Powertrain telemetry (iCAR V27 REEV Dual-Motor 4WD: 455 HP, 505 Nm)
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.gear = 'N';
    this.rpmNorm = 0.15;
    this.boostEnergy = 1.0;
    this.isBoosting = false;

    // Spec constants
    this.wheelbase = 2.91;
    this.maxSpeedMs = 46.5; // ~167 km/h boosted top speed on hills
    this.maxReverseMs = 13.5; // ~48 km/h
    this.wheelRadius = 0.43;
  }

  reset(x, y, z, headingRad) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.heading = headingRad;
    this.yawRate = 0;
    this.steerAngle = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.pitchVel = 0;
    this.rollVel = 0;
    this.verticalOffset = 0;
    this.verticalVel = 0;
    this.updateVisuals(0.016);
  }

  update(dt, input) {
    const clampedDt = Math.min(dt, 0.04);

    // Forward & Right unit vectors in XZ plane
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    const fwdX = sinH;
    const fwdZ = cosH;
    // Right vector (since +Y is up, forward=(sinH, 0, cosH) -> right=(-cosH, 0, sinH))
    const rightX = -cosH;
    const rightZ = sinH;

    // Decompose current XZ velocity into longitudinal (forward) and lateral (rightward) speeds
    let vLong = this.vel.x * fwdX + this.vel.z * fwdZ;
    let vLat = this.vel.x * rightX + this.vel.z * rightZ;
    const absSpeed = Math.hypot(vLong, vLat);
    this.forwardSpeed = vLong;
    this.speedKmh = absSpeed * 3.6;

    // Query terrain under vehicle center and 4 wheels
    const centerInfo = this.world.getGroundInfo(this.pos.x, this.pos.z);
    this.surfaceType = centerInfo.surface;

    // Sample front & rear terrain height for real Chung Hau Street hill slope gravity!
    const frontSample = this.world.getGroundInfo(
      this.pos.x + fwdX * (this.wheelbase * 0.5),
      this.pos.z + fwdZ * (this.wheelbase * 0.5)
    );
    const rearSample = this.world.getGroundInfo(
      this.pos.x - fwdX * (this.wheelbase * 0.5),
      this.pos.z - fwdZ * (this.wheelbase * 0.5)
    );
    const leftSample = this.world.getGroundInfo(
      this.pos.x - rightX * 0.94,
      this.pos.z - rightZ * 0.94
    );
    const rightSample = this.world.getGroundInfo(
      this.pos.x + rightX * 0.94,
      this.pos.z + rightZ * 0.94
    );

    const terrainSlopePitch = Math.atan2(frontSample.height - rearSample.height, this.wheelbase);
    const terrainSlopeRoll = Math.atan2(rightSample.height - leftSample.height, 1.88);
    this.roadGrade = Math.sin(terrainSlopePitch);

    // === 1. GTA 6 PROGRESSIVE STEERING + COUNTER-STEER ASSIST ===
    // Speed-sensitive maximum steering angle (36 deg low speed -> 13 deg high speed)
    const speedFactor = THREE.MathUtils.clamp(absSpeed / 36.0, 0, 1);
    const maxSteer = THREE.MathUtils.lerp(0.62, 0.23, speedFactor * 0.85);

    // Slip angle for natural GTA drift counter-steer feel
    this.slipAngle = absSpeed > 1.8 ? Math.atan2(vLat, Math.abs(vLong) + 0.5) : 0;
    const counterSteerAssist = (Math.abs(input.steer) < 0.15 && absSpeed > 5)
      ? THREE.MathUtils.clamp(-this.slipAngle * 0.45, -0.25, 0.25)
      : 0;

    // Note: input.steer > 0 means steer LEFT (+heading rotation), < 0 means steer RIGHT (-heading rotation)
    const targetSteer = input.steer * maxSteer + counterSteerAssist;
    const steerRate = Math.abs(input.steer) > 0.05 ? 5.6 : 7.8;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, steerRate * clampedDt);

    // === 2. GTA AUTOMATIC THROTTLE / BRAKE / REVERSE LOGIC ===
    let throttleCmd = 0;
    let brakeCmd = 0;
    let reverseMode = false;

    if (input.throttle > 0.01) {
      if (vLong < -1.2) {
        // Moving backward while pressing W -> brake first
        brakeCmd = input.throttle;
      } else {
        throttleCmd = input.throttle;
      }
    }

    if (input.brake > 0.01) {
      if (vLong > 1.1) {
        // Moving forward while pressing S -> strong hydraulic + regen braking
        brakeCmd = input.brake;
      } else {
        // Nearly stopped or reversing -> engage Reverse gear smoothly!
        reverseMode = true;
        throttleCmd = -input.brake;
      }
    }

    // Overboost (REEV Dual-Motor 455 HP torque burst)
    if (input.boost && throttleCmd > 0.2 && this.boostEnergy > 0.05) {
      this.isBoosting = true;
      this.boostEnergy = Math.max(0, this.boostEnergy - clampedDt * 0.28);
    } else {
      this.isBoosting = false;
      this.boostEnergy = Math.min(1.0, this.boostEnergy + clampedDt * 0.14);
    }

    // === 3. LONGITUDINAL FORCES (TORQUE, HILL GRAVITY, DRAG, BRAKING) ===
    const boostMult = this.isBoosting ? 1.42 : 1.0;
    // Off-road modified V27 maintains high traction even on dirt/rocky hill slopes!
    const surfaceGrip = this.surfaceType === 'offroad' ? 0.93 : (this.surfaceType === 'kerb' ? 0.96 : 1.0);

    let accelLong = 0;
    if (throttleCmd > 0) {
      // Instant electric REEV torque curve tapering near top speed
      const topRatio = THREE.MathUtils.clamp(vLong / (this.maxSpeedMs * boostMult), 0, 1);
      const driveAccel = 15.8 * boostMult * (1.0 - topRatio * topRatio * 0.82);
      accelLong += throttleCmd * driveAccel * surfaceGrip;
    } else if (throttleCmd < 0) {
      const revRatio = THREE.MathUtils.clamp(Math.abs(vLong) / this.maxReverseMs, 0, 1);
      accelLong += throttleCmd * 10.5 * (1.0 - revRatio * 0.8) * surfaceGrip;
    }

    // Braking deceleration
    if (brakeCmd > 0) {
      const sign = vLong >= 0 ? 1 : -1;
      accelLong -= sign * brakeCmd * 24.5 * surfaceGrip;
    }

    // Handbrake deceleration + rear lock
    if (input.handbrake) {
      const sign = vLong >= 0 ? 1 : -1;
      if (Math.abs(vLong) > 0.3) {
        accelLong -= sign * 11.5;
      } else {
        vLong = 0;
      }
    }

    // Real Ho Man Tin Hill Gravity along Chung Hau Street slope!
    // Auto hill-hold when stopped with light brake or idle so car feels planted like modern EV SUV
    if (absSpeed > 0.45 || Math.abs(throttleCmd) > 0.05) {
      accelLong -= 9.81 * Math.sin(terrainSlopePitch) * 0.72;
    }

    // Aerodynamic drag + rolling resistance
    const rollingDrag = this.surfaceType === 'offroad' ? 0.42 : 0.18;
    accelLong -= vLong * rollingDrag + vLong * Math.abs(vLong) * 0.0042;

    const prevVLong = vLong;
    vLong += accelLong * clampedDt;

    // Prevent brake jitter across zero
    if ((brakeCmd > 0 || (Math.abs(throttleCmd) < 0.01 && absSpeed < 0.35)) && prevVLong * vLong <= 0 && !reverseMode && throttleCmd === 0) {
      vLong = 0;
    }

    // === 4. LATERAL TIRE GRIP, YAW TURNING & GTA HANDBRAKE DRIFT ===
    // Bicycle kinematic + dynamic slip blend (smooth low-speed turning, thrilling high-speed powerslides)
    const dirSign = vLong >= -0.2 ? 1 : -1;
    const effectiveSpeed = Math.min(Math.abs(vLong), 27.0);
    const targetYawRate = (effectiveSpeed / this.wheelbase) * Math.tan(this.steerAngle) * dirSign;

    const yawResponsiveness = input.handbrake ? 7.5 : 11.5;
    this.yawRate += (targetYawRate - this.yawRate) * Math.min(1, yawResponsiveness * clampedDt);

    // Extra drift yaw kick when initiating handbrake turn at speed
    if (input.handbrake && Math.abs(vLong) > 5.0 && Math.abs(this.steerAngle) > 0.06) {
      this.yawRate += Math.sign(this.steerAngle) * 1.45 * clampedDt;
    }

    this.heading += this.yawRate * clampedDt;

    // Inject lateral velocity from turning inertia (centripetal slip) + kill lateral velocity via M/T tire grip
    vLat += vLong * this.yawRate * clampedDt * 0.52;
    const latGripDamping = input.handbrake
      ? 2.4 * surfaceGrip // smoky GTA powerslide!
      : (this.surfaceType === 'offroad' ? 7.6 : 10.4);
    vLat *= Math.exp(-latGripDamping * clampedDt);

    this.isDrifting = (Math.abs(vLat) > 3.1 && absSpeed > 6.5) || (input.handbrake && absSpeed > 5.0);

    // Reconstruct world XZ velocity
    const newSinH = Math.sin(this.heading);
    const newCosH = Math.cos(this.heading);
    const nFwdX = newSinH, nFwdZ = newCosH;
    const nRightX = -newCosH, nRightZ = newSinH;

    this.vel.x = nFwdX * vLong + nRightX * vLat;
    this.vel.z = nFwdZ * vLong + nRightZ * vLat;

    // Integrate position & check soft barrier collisions along road boundaries
    const nextX = this.pos.x + this.vel.x * clampedDt;
    const nextZ = this.pos.z + this.vel.z * clampedDt;

    const collision = this.world.resolveCollision(nextX, nextZ, 1.05);
    this.lastCollision = collision;
    if (collision.hit) {
      this.pos.x = collision.x;
      this.pos.z = collision.z;
      // Reflect / slide smoothly along Hong Kong guardrail or building wall
      const vn = this.vel.x * collision.nx + this.vel.z * collision.nz;
      if (vn < 0) {
        this.vel.x -= 1.32 * vn * collision.nx;
        this.vel.z -= 1.32 * vn * collision.nz;
        this.vel.x *= 0.78;
        this.vel.z *= 0.78;
      }
    } else {
      this.pos.x = nextX;
      this.pos.z = nextZ;
    }

    // === 5. LONG-TRAVEL OFF-ROAD SUSPENSION & CHASSIS WEIGHT TRANSFER ===
    const targetGroundY = this.world.getGroundInfo(this.pos.x, this.pos.z).height;
    // Vertical spring-damper so jumping kerbs or Chung Hau crests feels plush & bouncy!
    const heightDiff = targetGroundY - this.pos.y;
    if (heightDiff > 0) {
      // Ground pushing wheels up
      this.pos.y += heightDiff * Math.min(1, 22 * clampedDt);
      this.verticalVel = Math.max(0, heightDiff * 5.0);
    } else {
      // Gravity / suspension droop over crests
      this.verticalVel -= 20.0 * clampedDt;
      this.pos.y += this.verticalVel * clampedDt;
      if (this.pos.y < targetGroundY) {
        // Landing compression thump!
        const impact = Math.min(0.18, Math.abs(this.verticalVel) * 0.018);
        this.verticalOffset -= impact;
        this.pos.y = targetGroundY;
        this.verticalVel = 0;
      }
    }
    this.verticalOffset += (0 - this.verticalOffset) * Math.min(1, 9.0 * clampedDt);

    // Dynamic chassis pitch (nose dive on braking, squat on boost acceleration) & lateral body roll!
    const longG = (vLong - prevVLong) / Math.max(0.005, clampedDt);
    const latG = vLong * this.yawRate;

    // Positive bodyPitch in Three.js X-rotation: let's check sign!
    // Forward is +Z, Up is +Y, +X is Left -> Right-hand rule around +X rotates +Y toward +Z (nose DOWN / dive!).
    // So braking (longG < 0) -> positive pitch (+X rot); acceleration (longG > 0) -> negative pitch (nose UP squat!).
    const targetBodyPitch = THREE.MathUtils.clamp(-longG * 0.0048, -0.075, 0.085);
    // Around +Z (forward), positive Z rotation tilts +Y toward -X (Right side down!).
    // Steering left (yawRate > 0) creates outward rightward roll -> positive Z rotation!
    const targetBodyRoll = THREE.MathUtils.clamp(latG * 0.0078, -0.115, 0.115);

    this.bodyPitch += (targetBodyPitch - this.bodyPitch) * Math.min(1, 8.5 * clampedDt);
    this.bodyRoll += (targetBodyRoll - this.bodyRoll) * Math.min(1, 7.5 * clampedDt);

    // Off-road surface micro-articulation jitter
    const bumpiness = this.surfaceType === 'offroad' ? 0.025 : (this.surfaceType === 'kerb' ? 0.015 : 0.002);
    const speedNorm = Math.min(1, absSpeed / 18);

    // Wheel spin & gear telemetry
    this.wheelSpin += (vLong / this.wheelRadius) * clampedDt;
    if (vLong < -0.5) {
      this.gear = 'R';
      this.rpmNorm = THREE.MathUtils.clamp(0.2 + Math.abs(vLong) / this.maxReverseMs, 0.2, 0.95);
    } else if (absSpeed < 0.4 && Math.abs(throttleCmd) < 0.05) {
      this.gear = 'N';
      this.rpmNorm = 0.14;
    } else {
      // 6 simulated performance ratios for HUD excitement
      const thresholds = [0, 26, 52, 80, 110, 138];
      let g = 1;
      for (let i = 0; i < thresholds.length; i++) {
        if (this.speedKmh >= thresholds[i]) g = i + 1;
      }
      this.gear = 'D' + g;
      const low = thresholds[g - 1] || 0;
      const high = thresholds[g] || 175;
      this.rpmNorm = THREE.MathUtils.clamp(0.28 + ((this.speedKmh - low) / (high - low)) * 0.68, 0.22, 0.98);
    }

    // Update car lights & 4-wheel independent visual articulation
    this.car.setBraking(brakeCmd > 0.05 || input.handbrake);
    this.updateVisuals(clampedDt, terrainSlopePitch, terrainSlopeRoll, bumpiness * speedNorm);
  }

  updateVisuals(dt, slopePitch = 0, slopeRoll = 0, microBump = 0) {
    const root = this.car.root;
    root.position.copy(this.pos);

    // Orient root to road slope & heading
    const euler = new THREE.Euler(-slopePitch, this.heading, -slopeRoll, 'YXZ');
    root.quaternion.setFromEuler(euler);

    // Apply soft coilover body roll, pitch squat/dive, and vertical bounce to bodyGroup!
    const t = performance.now() * 0.018;
    const jitterY = microBump * Math.sin(t * 1.7);
    this.car.bodyGroup.position.y = this.verticalOffset + jitterY;
    this.car.bodyGroup.rotation.x = this.bodyPitch;
    this.car.bodyGroup.rotation.z = this.bodyRoll;

    // Articulate each of the 4 Mud-Terrain wheels independently
    for (let i = 0; i < this.car.wheels.length; i++) {
      const w = this.car.wheels[i];
      const wave = microBump * Math.sin(t * 2.3 + i * 1.6) * 1.8;
      // Outer wheels compress when body rolls
      const rollComp = -w.cfg.side * this.bodyRoll * 0.55;
      const pitchComp = (w.cfg.front ? -1 : 1) * this.bodyPitch * 0.65;
      const comp = THREE.MathUtils.clamp(rollComp + pitchComp + wave, -0.11, 0.13);
      this.wheelCompression[i] = comp;

      w.steerHub.position.y = this.wheelRadius + comp * 0.35;
      if (w.cfg.front) {
        w.steerHub.rotation.y = this.steerAngle;
      }
      // Spin tire around its local axle (X)
      w.spinGroup.children.forEach((part, idx) => {
        // Rotate whole wheel spinGroup around X (taking side flip into account)
      });
      w.spinGroup.rotation.order = 'YXZ';
      w.spinGroup.rotation.y = w.cfg.side < 0 ? Math.PI : 0;
      w.spinGroup.rotation.x = (w.cfg.side < 0 ? -1 : 1) * this.wheelSpin;
    }
  }
}
