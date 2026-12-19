package com.smarthome.model;

public class BatteryBank extends EnergyDevice {

    public static final double MIN_RESERVE_PERCENT = 10.0;
    public static final double MAX_RESERVE_PERCENT = 80.0;

    public static final String STATUS_IDLE = "IDLE";
    public static final String STATUS_CHARGING = "CHARGING";
    public static final String STATUS_DISCHARGING = "DISCHARGING";
    public static final String STATUS_FULL_STANDBY = "FULL_STANDBY";
    public static final String STATUS_RESERVE_LIMIT = "RESERVE_LIMIT";
    public static final String STATUS_DEPLETED = "DEPLETED";

    private static final double EPSILON = 1e-9;
    private static final double MAX_LIMIT = 1000000.0;

    private double capacityKwh;
    private double currentChargeKwh;
    private double maxOutputKw;
    private double maxChargeRateKw;
    private double reservePercentage;
    private double efficiency;
    private double currentPowerKw;
    private String status;

    public BatteryBank() {
        this("BAT-1", "LFP Home Battery", 8.0, 80.0, 3.0, 2.0, 40.0, 0.95);
    }

    public BatteryBank(String id,
                       String name,
                       double capacityKwh,
                       double initialChargePercent,
                       double maxOutputKw,
                       double maxChargeRateKw,
                       double reservePercentage,
                       double efficiency) {
        super(id, name, true);
        validatePositive(capacityKwh, "capacityKwh");
        validatePercent(initialChargePercent);
        validatePositive(maxOutputKw, "maxOutputKw");
        validatePositive(maxChargeRateKw, "maxChargeRateKw");
        validateReserveRange(reservePercentage);
        validateEfficiency(efficiency);

        this.capacityKwh = capacityKwh;
        this.currentChargeKwh = capacityKwh * (initialChargePercent / 100.0);
        this.maxOutputKw = maxOutputKw;
        this.maxChargeRateKw = maxChargeRateKw;
        this.reservePercentage = reservePercentage;
        this.efficiency = efficiency;
        this.currentPowerKw = 0.0;
        this.status = computeIdleStatus(false);
    }

    @Override
    public void turnOff() {
        super.turnOff();
        this.currentPowerKw = 0.0;
        this.status = STATUS_IDLE;
    }

    // charge with efficiency loss, capped by max charge rate and capacity
    public double charge(double inputKwh) {
        validateNonNegative(inputKwh, "inputKwh");
        if (!isActive() || inputKwh <= EPSILON) {
            this.currentPowerKw = 0.0;
            if (this.currentChargeKwh >= this.capacityKwh - EPSILON) {
                this.status = STATUS_FULL_STANDBY;
            }
            return 0.0;
        }

        double remainingCapacity = Math.max(0.0, this.capacityKwh - this.currentChargeKwh);
        if (remainingCapacity <= EPSILON) {
            this.currentPowerKw = 0.0;
            this.status = STATUS_FULL_STANDBY;
            return 0.0;
        }

        double maxAccepted = Math.min(this.maxChargeRateKw, remainingCapacity / this.efficiency);
        double acceptedInput = Math.min(inputKwh, maxAccepted);
        double storedEnergy = Math.min(remainingCapacity, acceptedInput * this.efficiency);

        this.currentChargeKwh = Math.min(this.capacityKwh, this.currentChargeKwh + storedEnergy);
        this.currentPowerKw = acceptedInput;
        this.status = (this.currentChargeKwh >= this.capacityKwh - EPSILON)
                ? STATUS_FULL_STANDBY
                : STATUS_CHARGING;
        return acceptedInput;
    }

    // reserve unlocks to 0% during blackout (emergency mode)
    public double discharge(double requestedKwh, boolean emergency) {
        validateNonNegative(requestedKwh, "requestedKwh");
        if (!isActive() || requestedKwh <= EPSILON) {
            this.currentPowerKw = 0.0;
            return 0.0;
        }

        double floorKwh = emergency ? 0.0 : getReserveFloorKwh();
        double usableStored = Math.max(0.0, this.currentChargeKwh - floorKwh);
        double maxDeliverable = Math.min(this.maxOutputKw, usableStored * this.efficiency);

        if (maxDeliverable <= EPSILON) {
            this.currentPowerKw = 0.0;
            this.status = computeExhaustedStatus(emergency);
            return 0.0;
        }

        double delivered = Math.min(requestedKwh, maxDeliverable);
        double drawnFromStorage = Math.min(usableStored, delivered / this.efficiency);
        this.currentChargeKwh = Math.max(0.0, this.currentChargeKwh - drawnFromStorage);
        if (this.currentChargeKwh < EPSILON) {
            this.currentChargeKwh = 0.0;
        }

        this.currentPowerKw = delivered;
        if (this.currentChargeKwh <= EPSILON) {
            this.status = STATUS_DEPLETED;
        } else if (!emergency && this.currentChargeKwh <= getReserveFloorKwh() + EPSILON) {
            this.status = STATUS_RESERVE_LIMIT;
        } else {
            this.status = STATUS_DISCHARGING;
        }
        return delivered;
    }

    public double getDeliverableKwh(boolean emergency) {
        if (!isActive()) {
            return 0.0;
        }
        double floorKwh = emergency ? 0.0 : getReserveFloorKwh();
        double usableStored = Math.max(0.0, this.currentChargeKwh - floorKwh);
        return Math.min(this.maxOutputKw, usableStored * this.efficiency);
    }

    public double getChargeHeadroomKwh() {
        if (!isActive()) {
            return 0.0;
        }
        double remainingCapacity = Math.max(0.0, this.capacityKwh - this.currentChargeKwh);
        return Math.min(this.maxChargeRateKw, remainingCapacity / this.efficiency);
    }

    public double getNeededToReserveKwh() {
        if (!isActive()) {
            return 0.0;
        }
        double deficit = Math.max(0.0, getReserveFloorKwh() - this.currentChargeKwh);
        return deficit / this.efficiency;
    }

    public double getChargePercentage() {
        if (this.capacityKwh <= 0.0) {
            return 0.0;
        }
        return Math.max(0.0, Math.min(100.0, (this.currentChargeKwh / this.capacityKwh) * 100.0));
    }

    public double getReserveFloorKwh() {
        return this.capacityKwh * (this.reservePercentage / 100.0);
    }

    public void markIdle(boolean blackoutMode) {
        this.currentPowerKw = 0.0;
        this.status = computeIdleStatus(blackoutMode);
    }

    public void resetToChargePercent(double percent) {
        validatePercent(percent);
        this.currentChargeKwh = this.capacityKwh * (percent / 100.0);
        markIdle(false);
    }

    @Override
    public double getCurrentPowerKw() {
        return currentPowerKw;
    }

    public double getCapacityKwh() {
        return capacityKwh;
    }

    public void setCapacityKwh(double capacityKwh) {
        validatePositive(capacityKwh, "capacityKwh");
        this.capacityKwh = capacityKwh;
        if (this.currentChargeKwh > capacityKwh) {
            this.currentChargeKwh = capacityKwh;
        }
    }

    public double getCurrentChargeKwh() {
        return currentChargeKwh;
    }

    public void setCurrentChargeKwh(double chargeKwh) {
        validateNonNegative(chargeKwh, "currentChargeKwh");
        if (chargeKwh > this.capacityKwh + 1e-6) {
            throw new IllegalArgumentException(
                    "Charge (" + chargeKwh + " kWh) exceeds capacity (" + this.capacityKwh + " kWh).");
        }
        this.currentChargeKwh = Math.min(this.capacityKwh, chargeKwh);
        markIdle(false);
    }

    public double getMaxOutputKw() {
        return maxOutputKw;
    }

    public void setMaxOutputKw(double maxOutputKw) {
        validatePositive(maxOutputKw, "maxOutputKw");
        this.maxOutputKw = maxOutputKw;
    }

    public double getMaxChargeRateKw() {
        return maxChargeRateKw;
    }

    public void setMaxChargeRateKw(double maxChargeRateKw) {
        validatePositive(maxChargeRateKw, "maxChargeRateKw");
        this.maxChargeRateKw = maxChargeRateKw;
    }

    public double getReservePercentage() {
        return reservePercentage;
    }

    public void setReservePercentage(double reservePercentage) {
        validateReserveRange(reservePercentage);
        this.reservePercentage = reservePercentage;
    }

    public double getEfficiency() {
        return efficiency;
    }

    public void setEfficiency(double efficiency) {
        validateEfficiency(efficiency);
        this.efficiency = efficiency;
    }

    public String getStatus() {
        return status;
    }

    private String computeExhaustedStatus(boolean emergency) {
        if (this.currentChargeKwh <= EPSILON) {
            return STATUS_DEPLETED;
        }
        if (!emergency && this.currentChargeKwh <= getReserveFloorKwh() + EPSILON) {
            return STATUS_RESERVE_LIMIT;
        }
        return STATUS_IDLE;
    }

    private String computeIdleStatus(boolean blackoutMode) {
        if (this.currentChargeKwh <= EPSILON) {
            return STATUS_DEPLETED;
        }
        if (this.currentChargeKwh >= this.capacityKwh - EPSILON) {
            return STATUS_FULL_STANDBY;
        }
        if (!blackoutMode && this.currentChargeKwh <= getReserveFloorKwh() + EPSILON) {
            return STATUS_RESERVE_LIMIT;
        }
        return STATUS_IDLE;
    }

    private static void validatePositive(double value, String field) {
        if (!(value > 0.0 && value <= MAX_LIMIT)) {
            throw new IllegalArgumentException(field + " must be > 0, got: " + value);
        }
    }

    private static void validateNonNegative(double value, String field) {
        if (!(value >= 0.0 && value <= MAX_LIMIT)) {
            throw new IllegalArgumentException(field + " must be >= 0, got: " + value);
        }
    }

    private static void validatePercent(double value) {
        if (!(value >= 0.0 && value <= 100.0)) {
            throw new IllegalArgumentException("Charge percentage must be in [0, 100], got: " + value);
        }
    }

    private static void validateEfficiency(double value) {
        if (!(value > 0.0 && value <= 1.0)) {
            throw new IllegalArgumentException("Efficiency must be in (0.0, 1.0], got: " + value);
        }
    }

    private static void validateReserveRange(double value) {
        if (!(value >= MIN_RESERVE_PERCENT && value <= MAX_RESERVE_PERCENT)) {
            throw new IllegalArgumentException(String.format(
                    "Reserve percentage must be between %.0f%% and %.0f%%, got: %.1f",
                    MIN_RESERVE_PERCENT, MAX_RESERVE_PERCENT, value));
        }
    }

    @Override
    public String toString() {
        return String.format(
                "BatteryBank[id=%s, name=%s, charge=%.2f/%.2f kWh (%.1f%%), power=%.2f kW, status=%s]",
                getId(), getName(), currentChargeKwh, capacityKwh,
                getChargePercentage(), currentPowerKw, status);
    }
}
