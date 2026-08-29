import { useEffect, useMemo, useRef, useState } from "react";

export type Page =
  | "overview"
  | "turbine"
  | "auxiliaries"
  | "electrical"
  | "units"
  | "spillway"
  | "procedures";
export type LampColor = "red" | "amber" | "green" | "blue";
export type LogEntry = {
  id: number;
  time: string;
  text: string;
  level: "ok" | "warn" | "alarm";
};
export type UnitState = {
  id: 1;
  brake: boolean;
  nitrogen: boolean;
  mivBypass: number;
  miv: number;
  wicket: number;
  wicketHydraulic: boolean;
  autoRunup: boolean;
  speedTarget: 0 | 100 | 200 | 248;
  rpm: number;
  excitationMaster: boolean;
  autoExcitation: boolean;
  excitation: number;
  voltage: number;
  c3: boolean;
  mw: number;
  synced: boolean;
  tripped: boolean;
  vibration: number;
  bearingTemp: number;
  shaftPumpLatched: boolean;
};
export type PlantState = {
  hydraulicPump: "off" | "A" | "B";
  hydraulicAuto: boolean;
  hydraulicPressure: number;
  hydraulicTemps: [number, number];
  hydraulicPreheaters: [boolean, boolean];
  hydraulicFans: [boolean, boolean];
  hydraulicRpm: [number, number];
  electricOilPump: boolean;
  oilCooling: boolean;
  oilAuto: boolean;
  oilPressure: number;
  oilTemp: number;
  oilFilter: "A" | "B";
  oilFilterDiff: [number, number];
  oilFilterBypass: boolean;
  maintenanceCalled: boolean;
  coolantValve: boolean;
  coolantPumps: [boolean, boolean];
  coolantFilter: "A" | "B";
  coolantFilterDiff: [number, number];
  coolantTemp: number;
  generatorCooling: boolean;
  generatorPreheater: boolean;
  generatorTemp: number;
  trashRackAuto: boolean;
  trashRackRunning: boolean;
  startupTransformer: boolean;
  islandFeed: boolean;
  busA: boolean;
  busA1: boolean;
  busB: boolean;
  busC: boolean;
  inverter: boolean;
  battery: number;
  edg: "off" | "runup" | "active";
  offsitePower: boolean;
  spillwayMaster: [boolean, boolean, boolean, boolean];
  spillways: [number, number, number, number];
  reservoir: number;
  tailwater: number;
  tailwaterDemand: number;
  gridDemand: number;
  points: number;
  unit: UnitState;
  acknowledged: boolean;
  logs: LogEntry[];
};
const coldUnit = (): UnitState => ({
  id: 1,
  brake: true,
  nitrogen: false,
  mivBypass: 0,
  miv: 0,
  wicket: 0,
  wicketHydraulic: false,
  autoRunup: false,
  speedTarget: 0,
  rpm: 0,
  excitationMaster: false,
  autoExcitation: false,
  excitation: 0,
  voltage: 0,
  c3: false,
  mw: 0,
  synced: false,
  tripped: false,
  vibration: 0.3,
  bearingTemp: 25,
  shaftPumpLatched: false,
});
const initial: PlantState = {
  hydraulicPump: "off",
  hydraulicAuto: false,
  hydraulicPressure: 0,
  hydraulicTemps: [24, 24],
  hydraulicPreheaters: [false, false],
  hydraulicFans: [false, false],
  hydraulicRpm: [0, 0],
  electricOilPump: false,
  oilCooling: false,
  oilAuto: false,
  oilPressure: 0,
  oilTemp: 24,
  oilFilter: "A",
  oilFilterDiff: [1.2, 1.2],
  oilFilterBypass: false,
  maintenanceCalled: false,
  coolantValve: false,
  coolantPumps: [false, false],
  coolantFilter: "A",
  coolantFilterDiff: [1.1, 1.1],
  coolantTemp: 21,
  generatorCooling: false,
  generatorPreheater: false,
  generatorTemp: 24,
  trashRackAuto: false,
  trashRackRunning: false,
  startupTransformer: true,
  islandFeed: false,
  busA: true,
  busA1: false,
  busB: false,
  busC: false,
  inverter: true,
  battery: 100,
  edg: "off",
  offsitePower: true,
  spillwayMaster: [false, false, false, false],
  spillways: [0, 0, 0, 0],
  reservoir: 78.4,
  tailwater: 5.2,
  tailwaterDemand: 6,
  gridDemand: 250,
  points: 6420,
  unit: coldUnit(),
  acknowledged: false,
  logs: [],
};
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const stamp = () =>
  new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
const ease = (value: number, target: number, factor: number) =>
  value + (target - value) * factor;

export function usePlantSimulator() {
  const [state, setState] = useState<PlantState>(() => {
    try {
      const saved = localStorage.getItem("hes-simulator-v3");
      return saved
        ? {
            ...initial,
            ...JSON.parse(saved),
            logs: [],
            unit: { ...coldUnit(), ...JSON.parse(saved).unit },
          }
        : initial;
    } catch {
      return initial;
    }
  });
  const latest = useRef(state);
  latest.current = state;
  const log = (text: string, level: LogEntry["level"] = "ok") =>
    setState((s) => ({
      ...s,
      logs: [
        { id: Date.now() + Math.random(), time: stamp(), text, level },
        ...s.logs,
      ].slice(0, 30),
    }));
  const patch = (value: Partial<PlantState>) =>
    setState((s) => ({ ...s, ...value }));
  const patchUnit = (value: Partial<UnitState>) =>
    setState((s) => ({ ...s, unit: { ...s.unit, ...value } }));

  useEffect(() => {
    const timer = setInterval(
      () =>
        setState((s) => {
          const u = s.unit;
          const busBAvailable = s.busB || u.synced;
          const hydraulicPreheaters = [...s.hydraulicPreheaters] as [
            boolean,
            boolean,
          ];
          const hydraulicFans = [...s.hydraulicFans] as [boolean, boolean];
          if (s.hydraulicAuto) {
            [0, 1].forEach((i) => {
              const powered = i === 0 ? s.offsitePower : busBAvailable;
              if (powered) {
                if (s.hydraulicTemps[i] < 40) {
                  hydraulicPreheaters[i] = true;
                  hydraulicFans[i] = false;
                } else if (s.hydraulicTemps[i] > 42) {
                  hydraulicPreheaters[i] = false;
                  hydraulicFans[i] = true;
                } else {
                  hydraulicPreheaters[i] = false;
                  hydraulicFans[i] = false;
                }
              }
            });
          }
          const hydraulicTemps = [0, 1].map((i) => {
            const powered = i === 0 ? s.offsitePower : busBAvailable;
            const heat = hydraulicPreheaters[i] && powered ? 0.16 : 0;
            const cool = hydraulicFans[i] && powered ? 0.1 : 0;
            return clamp(
              s.hydraulicTemps[i] +
                heat -
                cool -
                (s.hydraulicTemps[i] - 23) * 0.003,
              5,
              85,
            );
          }) as [number, number];
          let hydraulicPump = s.hydraulicPump;
          if (s.hydraulicAuto) {
            const desired = u.synced ? "B" : "A";
            const desiredTemp =
              desired === "A" ? hydraulicTemps[0] : hydraulicTemps[1];
            if (desiredTemp >= 38 && desiredTemp <= 44) hydraulicPump = desired;
          }
          const selected =
            hydraulicPump === "A" ? 0 : hydraulicPump === "B" ? 1 : -1;
          const selectedPowered =
            selected === 0
              ? s.offsitePower
              : selected === 1
                ? busBAvailable
                : false;
          const temp =
            selected === 0
              ? hydraulicTemps[0]
              : selected === 1
                ? hydraulicTemps[1]
                : 24;
          const hydraulicRpmTarget =
            selectedPowered && temp >= 38 && temp <= 44
              ? 100
              : selectedPowered
                ? clamp(100 - Math.abs(temp - 41) * 13, 0, 100)
                : 0;
          const hydraulicRpm = [
            ease(
              s.hydraulicRpm[0],
              selected === 0 ? hydraulicRpmTarget : 0,
              0.1,
            ),
            ease(
              s.hydraulicRpm[1],
              selected === 1 ? hydraulicRpmTarget : 0,
              0.1,
            ),
          ] as [number, number];
          const hydraulicPressure = clamp(
            ease(
              s.hydraulicPressure,
              selected === 0
                ? hydraulicRpm[0] * 1.82
                : selected === 1
                  ? hydraulicRpm[1] * 1.82
                  : 0,
              0.08,
            ),
            0,
            185,
          );
          const coolantFlow =
            s.coolantValve && s.coolantPumps[0] && s.coolantPumps[1];
          const activeCoolant = s.coolantFilter === "A" ? 0 : 1;
          const coolantDiff = [...s.coolantFilterDiff] as [number, number];
          coolantDiff[activeCoolant] = clamp(
            coolantDiff[activeCoolant] + (coolantFlow ? 0.0005 : 0),
            0.2,
            6,
          );
          const coolantTemp = clamp(
            ease(s.coolantTemp, coolantFlow ? 25 : 55, 0.012),
            5,
            90,
          );
          // Once the shaft pump picks up at 150 RPM it stays primed until the
          // rotor stops, so the electric-to-shaft-pump handover is stable.
          const shaftPumpLatched =
            u.rpm > 3 && (u.shaftPumpLatched || u.rpm >= 150);
          const shaftPump = shaftPumpLatched;
          const oilTarget = s.electricOilPump || shaftPump ? 4.2 : 0;
          const oilPressure = clamp(
            ease(
              s.oilPressure,
              oilTarget * (s.oilFilterBypass ? 0.82 : 1),
              0.09,
            ),
            0,
            5,
          );
          const activeOil = s.oilFilter === "A" ? 0 : 1;
          const oilDiff = [...s.oilFilterDiff] as [number, number];
          oilDiff[activeOil] = clamp(
            oilDiff[activeOil] + (oilPressure > 0 ? 0.0012 : 0),
            0.5,
            6,
          );
          const oilCooling = s.oilAuto
            ? s.oilTemp > 50
              ? true
              : s.oilTemp < 42
                ? false
                : s.oilCooling
            : s.oilCooling;
          const oilTempTarget = u.rpm > 10 ? 62 : 24;
          const oilTemp = clamp(
            ease(
              s.oilTemp,
              oilTempTarget,
              oilCooling && coolantFlow ? 0.018 : 0.007,
            ),
            8,
            110,
          );
    // Wickets use electric drive at low speed; hydraulic drive takes over after pressure is available.
    const gatePower = u.wicketHydraulic ? hydraulicPressure > 120 : s.offsitePower;
          const wicket =
            gatePower && !u.tripped ? u.wicket : Math.max(0, u.wicket - 1.25);
          const lubricationSafe =
            oilPressure > 2.2 &&
            (s.electricOilPump || shaftPump);
          const canTurn =
            !u.brake && u.miv > 90 && lubricationSafe && !u.tripped;
          const turbineRpmTarget = canTurn
            ? u.autoRunup
              ? u.speedTarget
              : wicket * 2.48
            : 0;
          const rpm = clamp(ease(u.rpm, turbineRpmTarget, 0.035), 0, 285);
          const excitation = clamp(
            ease(
              u.excitation,
              u.excitationMaster ? (u.autoExcitation ? 82 : u.excitation) : 0,
              0.05,
            ),
            0,
            110,
          );
          const voltage = clamp(((rpm / 248) * 13.8 * excitation) / 82, 0, 16);
          const preGenTemp = s.generatorTemp;
          const generatorTemp = clamp(
            s.generatorCooling && coolantFlow
              ? ease(preGenTemp, 34, 0.018)
              : s.generatorPreheater
                ? ease(preGenTemp, 42, 0.015)
                : preGenTemp,
            3,
            120,
          );
          // A stopped shaft cannot be damaged by an automatic turbine trip.  Faults
          // still annunciates at standstill, but protection only latches after 3 RPM.
          // The lube system has no low-temperature trip: it starts at ambient and
          // warms naturally as the shaft turns; only overheating is destructive.
          const generatorTrip = generatorTemp < 12 || generatorTemp > 85;
          const oilTrip = oilTemp > 78;
          const pressureTrip =
            u.wicketHydraulic && hydraulicPressure < 35 && wicket <= 0;
          const preliminaryMw =
            u.c3 && Math.abs(rpm - 248) < 3 && Math.abs(voltage - 13.8) < 1
              ? clamp(wicket * 4.5 - 40, 0, 410)
              : 0;
          const bearingTemp = clamp(
            ease(
              u.bearingTemp,
              25 + preliminaryMw * 0.11 + (oilPressure < 2 ? 38 : 0),
              0.01,
            ),
            15,
            125,
          );
          const vibration = clamp(
            0.3 + Math.abs(248 - rpm) / 90 + (wicket > 90 ? 0.5 : 0),
            0.2,
            5,
          );
          const automaticTrip =
            rpm > 3 &&
            (generatorTrip ||
              oilTrip ||
              pressureTrip ||
              bearingTemp > 105 ||
              vibration > 4);
          const trip = u.tripped || automaticTrip;
          const synced =
            u.c3 &&
            !trip &&
            Math.abs(rpm - 248) < 3 &&
            Math.abs(voltage - 13.8) < 1;
          const unit = {
            ...u,
            rpm,
            excitation,
            voltage,
            wicket: trip ? Math.max(0, wicket - 2.5) : wicket,
            miv: trip ? Math.max(0, u.miv - 2) : u.miv,
            c3: u.c3 && !trip,
            mw: trip ? 0 : preliminaryMw,
            synced,
            tripped: trip,
            bearingTemp,
            vibration,
            shaftPumpLatched,
          };
          const flow =
            unit.wicket * (unit.miv / 100) +
            s.spillways.reduce((a, b) => a + b, 0) * 0.55;
          const reservoir = clamp(
            s.reservoir + 0.006 - flow * 0.000035,
            4,
            100,
          );
          const tailwater = clamp(
            ease(s.tailwater, 2.5 + flow * 0.035, 0.025),
            0,
            15,
          );
          const autoCount = [
            s.hydraulicAuto,
            s.oilAuto,
            u.autoExcitation,
          ].filter(Boolean).length;
          const autoDeduction = autoCount * 0.05;
          const trashRackRunning = s.trashRackAuto && unit.wicket > 15;
          return {
            ...s,
            hydraulicPump,
            hydraulicPreheaters,
            hydraulicFans,
            hydraulicTemps,
            hydraulicRpm,
            hydraulicPressure,
            coolantFilterDiff: coolantDiff,
            coolantTemp,
            oilCooling,
            oilPressure,
            oilFilterDiff: oilDiff,
            oilTemp,
            generatorTemp,
            unit,
            reservoir,
            tailwater,
            busB: busBAvailable,
            trashRackRunning,
            points: Math.max(0, s.points - autoDeduction / 4),
            acknowledged: false,
          };
        }),
      250,
    );
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const timer = setInterval(
      () =>
        setState((s) => ({
          ...s,
          gridDemand: clamp(
            s.gridDemand +
              (Math.random() > 0.5 ? 1 : -1) *
                Math.floor(1 + Math.random() * 65),
            1,
            410,
          ),
        })),
      55000,
    );
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const timer = setInterval(
      () =>
        localStorage.setItem(
          "hes-simulator-v3",
          JSON.stringify({ ...latest.current, logs: [] }),
        ),
      2000,
    );
    return () => clearInterval(timer);
  }, []);
  const totalMw = state.unit.mw;
  const alarms = useMemo(() => {
    const a: { text: string; color: LampColor }[] = [];
    const u = state.unit;
    if (state.hydraulicPressure < 120)
      a.push({ text: "HYDRAULIC PRESSURE LOW", color: "red" });
    else a.push({ text: "PRESSURE NORMAL", color: "green" });
    if (state.hydraulicTemps[0] < 38 || state.hydraulicTemps[0] > 44)
      a.push({ text: "PUMP A TEMP OUTSIDE BAND", color: "amber" });
    if (state.hydraulicTemps[1] < 38 || state.hydraulicTemps[1] > 44)
      a.push({ text: "PUMP B TEMP OUTSIDE BAND", color: "amber" });
    if (
      state.oilFilterDiff[state.oilFilter === "A" ? 0 : 1] >= 4 &&
      !state.oilFilterBypass
    )
      a.push({ text: "OIL FILTER DIFFERENTIAL HIGH", color: "red" });
    if (state.generatorTemp < 12)
      a.push({ text: "GENERATOR TEMP LOW", color: "red" });
    if (state.generatorTemp > 85)
      a.push({ text: "GENERATOR TEMP HIGH", color: "red" });
    if (u.tripped) a.push({ text: "UNIT 1 TRIP", color: "red" });
    if (u.synced) a.push({ text: "UNIT 1 SYNCED", color: "green" });
    if (u.autoExcitation) a.push({ text: "AVR ENABLED", color: "blue" });
    if (totalMw < state.gridDemand - 5)
      a.push({ text: "UNDER DEMAND", color: "amber" });
    if (totalMw > state.gridDemand + 5)
      a.push({ text: "OVER DEMAND", color: "amber" });
    if (Math.abs(state.tailwater - state.tailwaterDemand) < 0.5)
      a.push({ text: "TAILWATER ON DEMAND", color: "green" });
    return a;
  }, [state, totalMw]);
  const command = {
    setHydraulicPump: (hydraulicPump: PlantState["hydraulicPump"]) => {
      patch({ hydraulicPump });
      log(
        `Hydraulic pump ${hydraulicPump === "off" ? "stopped" : hydraulicPump + " selected"}`,
      );
    },
    toggle: (key: keyof PlantState) =>
      setState((s) => ({ ...s, [key]: !s[key] })),
    setHydraulicTempControl: (
      i: 0 | 1,
      key: "preheater" | "fan",
      value: boolean,
    ) =>
      setState((s) => {
        const arr = [
          ...(key === "preheater" ? s.hydraulicPreheaters : s.hydraulicFans),
        ] as [boolean, boolean];
        arr[i] = value;
        return key === "preheater"
          ? { ...s, hydraulicPreheaters: arr }
          : { ...s, hydraulicFans: arr };
      }),
    setCoolantPump: (i: 0 | 1, v: boolean) =>
      setState((s) => {
        const pumps = [...s.coolantPumps] as [boolean, boolean];
        pumps[i] = v;
        return { ...s, coolantPumps: pumps };
      }),
    setCoolantFilter: (v: "A" | "B") => patch({ coolantFilter: v }),
    setOilFilter: (v: "A" | "B") => patch({ oilFilter: v }),
    callMaintenance: () => {
      setState((s) => {
        const oil = [0.6, 0.6] as [number, number];
        const cool = [0.6, 0.6] as [number, number];
        return {
          ...s,
          maintenanceCalled: true,
          oilFilterDiff: oil,
          coolantFilterDiff: cool,
        };
      });
      log("Maintenance called — filters replaced");
    },
    setEdg: (edg: PlantState["edg"]) => patch({ edg }),
    setUnit: (value: Partial<UnitState>) => patchUnit(value),
    setMiv: (target: number) => {
      const u = latest.current.unit;
      if (target > 0 && (!u.nitrogen || u.mivBypass < 99)) {
        log("MIV open blocked — bypass and nitrogen required", "warn");
        return;
      }
      patchUnit({ miv: target });
      log(`MIV commanded ${target}%`);
    },
    setC3: (closed: boolean) => {
      const u = latest.current.unit;
      if (
        closed &&
        (Math.abs(u.rpm - 248) > 3 || Math.abs(u.voltage - 13.8) > 1)
      ) {
        log("C3 close blocked — generator not synchronized", "alarm");
        return;
      }
      patchUnit({ c3: closed });
      log(`Breaker C3 ${closed ? "closed" : "opened"}`, closed ? "ok" : "warn");
    },
    adjustWicket: (percent: number) =>
      setState((s) => ({
        ...s,
        unit: { ...s.unit, wicket: clamp(s.unit.wicket + percent, 0, 100) },
      })),
    trip: () => {
      patchUnit({ tripped: true, c3: false, autoRunup: false });
      log("UNIT 1 MANUAL TRIP", "alarm");
    },
    resetTrip: () => {
      if (latest.current.unit.rpm > 5) {
        log("Trip reset blocked — shaft turning", "warn");
        return;
      }
      patchUnit({ tripped: false });
      log("Unit 1 trip reset");
    },
    setSpillway: (i: number, v: number) =>
      setState((s) => {
        const gates = [...s.spillways] as PlantState["spillways"];
        gates[i] = s.spillwayMaster[i] ? v : 0;
        return { ...s, spillways: gates };
      }),
    setSpillMaster: (i: number, v: boolean) =>
      setState((s) => {
        const masters = [...s.spillwayMaster] as PlantState["spillwayMaster"];
        masters[i] = v;
        return { ...s, spillwayMaster: masters };
      }),
    setDemand: (gridDemand: number) => patch({ gridDemand }),
    acknowledge: () => patch({ acknowledged: true }),
    reset: () => {
      setState({
        ...initial,
        logs: [
          {
            id: Date.now(),
            time: stamp(),
            text: "Simulator reset to cold plant",
            level: "warn",
          },
        ],
      });
      localStorage.removeItem("hes-simulator-v3");
    },
    warmStart: () => {
      const u = {
        ...coldUnit(),
        brake: false,
        nitrogen: true,
        mivBypass: 100,
        miv: 100,
        wicket: 62,
        wicketHydraulic: true,
        autoRunup: true,
        speedTarget: 248 as const,
        rpm: 248,
        excitationMaster: true,
        autoExcitation: false,
        excitation: 82,
        voltage: 13.8,
        c3: true,
        synced: true,
        mw: 239,
      };
      setState((s) => ({
        ...s,
        hydraulicPump: "B",
        hydraulicPressure: 182,
        hydraulicTemps: [41, 41],
        hydraulicRpm: [0, 100],
        oilCooling: true,
        oilPressure: 4.2,
        oilTemp: 42,
        coolantValve: true,
        coolantPumps: [true, true],
        generatorCooling: true,
        generatorTemp: 38,
        islandFeed: true,
        startupTransformer: false,
        busA1: true,
        busB: true,
        busC: true,
        unit: u,
        logs: [
          {
            id: Date.now(),
            time: stamp(),
            text: "Warm Unit 1 operating scenario loaded",
            level: "ok",
          },
        ],
      }));
    },
  };
  return { state, totalMw, alarms, command, log };
}
export const rank = (p: number) =>
  p >= 300000
    ? "Manager"
    : p >= 150000
      ? "CCRO"
      : p >= 75000
        ? "Senior Supervisor"
        : p >= 25000
          ? "Supervisor"
          : p >= 10000
            ? "Senior Operator"
            : p >= 5000
              ? "Operator"
              : p >= 2000
                ? "Junior Operator"
                : p >= 500
                  ? "Trainee"
                  : "Visitor";
