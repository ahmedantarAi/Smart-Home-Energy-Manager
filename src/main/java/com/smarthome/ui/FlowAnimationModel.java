package com.smarthome.ui;

import com.smarthome.model.HourlySnapshot;

import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

public final class FlowAnimationModel {

    public static final double FLOW_EPSILON = 1e-6;
    private static final double REFERENCE_MAX_KW = 5.0;
    private static final double MIN_SPEED = 0.20;
    private static final double MAX_SPEED = 1.00;
    private static final double MAX_DURATION_SEC = 2.60;
    private static final double MIN_DURATION_SEC = 0.75;

    public enum FlowPath {
        SOLAR_TO_HOME,
        SOLAR_TO_BATTERY,
        BATTERY_TO_HOME,
        GRID_TO_HOME,
        GRID_TO_BATTERY
    }

    public static final class PathState {
        private final FlowPath path;
        private final double powerKw;
        private final boolean active;
        private final double normalizedSpeed;
        private final double durationSeconds;
        private final int particleCount;

        public PathState(FlowPath path,
                         double powerKw,
                         boolean active,
                         double normalizedSpeed,
                         double durationSeconds,
                         int particleCount) {
            this.path = path;
            this.powerKw = sanitize(powerKw);
            this.active = active;
            this.normalizedSpeed = sanitize(normalizedSpeed);
            this.durationSeconds = sanitize(durationSeconds);
            this.particleCount = Math.max(0, particleCount);
        }

        public FlowPath getPath() {
            return path;
        }

        public double getPowerKw() {
            return powerKw;
        }

        public boolean isActive() {
            return active;
        }

        public double getNormalizedSpeed() {
            return normalizedSpeed;
        }

        public double getDurationSeconds() {
            return durationSeconds;
        }

        public int getParticleCount() {
            return particleCount;
        }
    }

    private final Map<FlowPath, PathState> states;
    private final Set<FlowPath> activePaths;
    private final boolean paused;
    private final boolean gridOffline;

    private FlowAnimationModel(Map<FlowPath, PathState> states, boolean paused, boolean gridOffline) {
        this.states = Collections.unmodifiableMap(states);
        EnumSet<FlowPath> active = EnumSet.noneOf(FlowPath.class);
        for (PathState ps : states.values()) {
            if (ps.isActive()) {
                active.add(ps.getPath());
            }
        }
        this.activePaths = Collections.unmodifiableSet(active);
        this.paused = paused;
        this.gridOffline = gridOffline;
    }

    public static FlowAnimationModel fromSnapshot(HourlySnapshot snapshot, boolean paused) {
        if (snapshot == null) {
            return empty(paused, false);
        }
        boolean gridOffline = snapshot.isBlackoutMode();
        return fromFlows(
                snapshot.getSolarToHomeKwh(),
                snapshot.getSolarToBatteryKwh(),
                snapshot.getBatteryToHomeKwh(),
                gridOffline ? 0.0 : snapshot.getGridToHomeKwh(),
                gridOffline ? 0.0 : snapshot.getGridToBatteryKwh(),
                paused,
                gridOffline
        );
    }

    public static FlowAnimationModel fromFlows(double solarToHomeKw,
                                               double solarToBatteryKw,
                                               double batteryToHomeKw,
                                               double gridToHomeKw,
                                               double gridToBatteryKw,
                                               boolean paused,
                                               boolean gridOffline) {
        Map<FlowPath, PathState> map = new EnumMap<>(FlowPath.class);
        map.put(FlowPath.SOLAR_TO_HOME, buildPathState(FlowPath.SOLAR_TO_HOME, solarToHomeKw, paused));
        map.put(FlowPath.SOLAR_TO_BATTERY, buildPathState(FlowPath.SOLAR_TO_BATTERY, solarToBatteryKw, paused));
        map.put(FlowPath.BATTERY_TO_HOME, buildPathState(FlowPath.BATTERY_TO_HOME, batteryToHomeKw, paused));
        map.put(FlowPath.GRID_TO_HOME, buildPathState(FlowPath.GRID_TO_HOME, gridOffline ? 0.0 : gridToHomeKw, paused));
        map.put(FlowPath.GRID_TO_BATTERY, buildPathState(FlowPath.GRID_TO_BATTERY, gridOffline ? 0.0 : gridToBatteryKw, paused));
        return new FlowAnimationModel(map, paused, gridOffline);
    }

    public static FlowAnimationModel empty(boolean paused, boolean gridOffline) {
        return fromFlows(0.0, 0.0, 0.0, 0.0, 0.0, paused, gridOffline);
    }

    private static PathState buildPathState(FlowPath path, double rawKw, boolean paused) {
        double kw = sanitize(rawKw);
        if (kw <= FLOW_EPSILON) {
            return new PathState(path, 0.0, false, 0.0, 0.0, 0);
        }
        double speed = computeNormalizedSpeed(kw);
        double durationSec = computeDurationSeconds(kw);
        int count = computeParticleCount(kw);
        if (paused) {
            return new PathState(path, kw, false, 0.0, durationSec, 0);
        }
        return new PathState(path, kw, true, speed, durationSec, count);
    }

    public static double computeNormalizedSpeed(double kw) {
        double safe = sanitize(kw);
        if (safe <= FLOW_EPSILON) {
            return 0.0;
        }
        double ratio = Math.min(1.0, safe / REFERENCE_MAX_KW);
        return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * ratio;
    }

    public static double computeDurationSeconds(double kw) {
        double speed = computeNormalizedSpeed(kw);
        if (speed <= 0.0) {
            return 0.0;
        }
        double duration = MAX_DURATION_SEC - (MAX_DURATION_SEC - MIN_DURATION_SEC) * speed;
        return Math.max(MIN_DURATION_SEC, Math.min(MAX_DURATION_SEC, duration));
    }

    public static int computeParticleCount(double kw) {
        double safe = sanitize(kw);
        if (safe <= FLOW_EPSILON) {
            return 0;
        }
        if (safe < 0.6) {
            return 2;
        }
        if (safe < 1.8) {
            return 3;
        }
        if (safe < 3.5) {
            return 4;
        }
        return 5;
    }

    public PathState getPathState(FlowPath path) {
        return states.get(path);
    }

    public Map<FlowPath, PathState> getAllStates() {
        return states;
    }

    public Set<FlowPath> getActivePaths() {
        return activePaths;
    }

    public boolean isPathActive(FlowPath path) {
        return activePaths.contains(path);
    }

    public double getPowerKw(FlowPath path) {
        PathState state = states.get(path);
        return state == null ? 0.0 : state.getPowerKw();
    }

    public double getNormalizedSpeed(FlowPath path) {
        PathState state = states.get(path);
        return state == null ? 0.0 : state.getNormalizedSpeed();
    }

    public double getDurationSeconds(FlowPath path) {
        PathState state = states.get(path);
        return state == null ? 0.0 : state.getDurationSeconds();
    }

    public boolean isPaused() {
        return paused;
    }

    public boolean isGridOffline() {
        return gridOffline;
    }

    private static double sanitize(double value) {
        if (!Double.isFinite(value) || value < 0.0) {
            return 0.0;
        }
        return value;
    }
}
