package com.smarthome.model;

public class SolarPanel extends EnergyDevice implements PowerProducer {

    private static final int SUNRISE_HOUR = 6;
    private static final int SUNSET_HOUR = 18;
    private static final double MAX_CAPACITY_LIMIT_KW = 10000.0;

    private double maxCapacityKw;
    private double efficiency;
    private double currentOutputKw;

    public SolarPanel() {
        this("SOL-1", "Rooftop Solar Array", 4.0, 0.85);
    }

    public SolarPanel(String id, String name, double maxCapacityKw, double efficiency) {
        super(id, name, true);
        validateCapacity(maxCapacityKw);
        validateEfficiency(efficiency);
        this.maxCapacityKw = maxCapacityKw;
        this.efficiency = efficiency;
        this.currentOutputKw = 0.0;
    }

    @Override
    public void turnOff() {
        super.turnOff();
        this.currentOutputKw = 0.0;
    }

    // daytime sine curve (06:00-17:59) scaled by weather and efficiency
    public double previewPowerKw(int hour, String weather) {
        if (hour < 0 || hour > 23) {
            throw new IllegalArgumentException("Hour must be between 0 and 23, got: " + hour);
        }
        if (weather == null || !Weather.isValid(weather)) {
            throw new IllegalArgumentException("Unsupported weather condition: " + weather);
        }
        if (!isActive() || hour < SUNRISE_HOUR || hour >= SUNSET_HOUR) {
            return 0.0;
        }
        double curve = Math.sin(Math.PI * (hour - 5.5) / 13.0);
        double rawKw = maxCapacityKw * efficiency * curve * Weather.getMultiplier(weather);
        return Math.max(0.0, Math.min(rawKw, maxCapacityKw));
    }

    @Override
    public double generatePowerKw(int hour, String weather) {
        double output = previewPowerKw(hour, weather);
        this.currentOutputKw = output;
        return output;
    }

    @Override
    public double getCurrentPowerKw() {
        return currentOutputKw;
    }

    public double getMaxCapacityKw() {
        return maxCapacityKw;
    }

    public void setMaxCapacityKw(double maxCapacityKw) {
        validateCapacity(maxCapacityKw);
        this.maxCapacityKw = maxCapacityKw;
    }

    public double getEfficiency() {
        return efficiency;
    }

    public void setEfficiency(double efficiency) {
        validateEfficiency(efficiency);
        this.efficiency = efficiency;
    }

    public double getCurrentOutputKw() {
        return currentOutputKw;
    }

    private static void validateCapacity(double value) {
        if (!(value > 0.0 && value <= MAX_CAPACITY_LIMIT_KW)) {
            throw new IllegalArgumentException(
                    "Solar capacity must be in (0, " + MAX_CAPACITY_LIMIT_KW + "] kW, got: " + value);
        }
    }

    private static void validateEfficiency(double value) {
        if (!(value > 0.0 && value <= 1.0)) {
            throw new IllegalArgumentException("Solar efficiency must be in (0.0, 1.0], got: " + value);
        }
    }

    @Override
    public String toString() {
        return String.format(
                "SolarPanel[id=%s, name=%s, capacity=%.2f kW, eff=%.2f, output=%.2f kW, active=%s]",
                getId(), getName(), maxCapacityKw, efficiency, currentOutputKw, isActive());
    }
}
