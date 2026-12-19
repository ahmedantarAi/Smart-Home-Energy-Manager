package com.smarthome.model;

import java.util.Date;

public abstract class Appliance extends EnergyDevice
        implements PowerConsumer, Comparable<Appliance>, Cloneable {

    private static final double MAX_RATED_POWER_KW = 1000.0;

    private double ratedPowerKw;
    private boolean autoDisconnected;

    public Appliance() {
        this("APP-000", "Unnamed Appliance", 0.1);
    }

    public Appliance(String id, String name, double ratedPowerKw) {
        super(id, name);
        validateRatedPower(ratedPowerKw);
        this.ratedPowerKw = ratedPowerKw;
        this.autoDisconnected = false;
    }

    public double getRatedPowerKw() {
        return ratedPowerKw;
    }

    public void setRatedPowerKw(double ratedPowerKw) {
        validateRatedPower(ratedPowerKw);
        this.ratedPowerKw = ratedPowerKw;
    }

    public boolean isAutoDisconnected() {
        return autoDisconnected;
    }

    public void setAutoDisconnected(boolean autoDisconnected) {
        this.autoDisconnected = autoDisconnected;
    }

    @Override
    public double consumePowerKw() {
        return isActive() ? ratedPowerKw : 0.0;
    }

    @Override
    public double getCurrentPowerKw() {
        return consumePowerKw();
    }

    // abstract method implemented by CriticalAppliance and NonCriticalAppliance
    public abstract boolean isCritical();

    // compare by power so Collections.sort puts heaviest last
    @Override
    public int compareTo(Appliance other) {
        if (other == null) {
            throw new NullPointerException("Cannot compare Appliance with null.");
        }
        if (this.ratedPowerKw > other.ratedPowerKw) {
            return 1;
        } else if (this.ratedPowerKw < other.ratedPowerKw) {
            return -1;
        } else {
            return 0;
        }
    }

    // deep copy so cloned appliance has its own Date
    @Override
    public Object clone() throws CloneNotSupportedException {
        Appliance cloned = (Appliance) super.clone();
        Date originalDate = getDateAdded();
        if (originalDate != null) {
            cloned.setDateAdded(new Date(originalDate.getTime()));
        }
        return cloned;
    }

    private static void validateRatedPower(double powerKw) {
        if (!(powerKw > 0.0 && powerKw <= MAX_RATED_POWER_KW)) {
            throw new IllegalArgumentException(
                    "Rated power must be greater than 0 and at most "
                            + MAX_RATED_POWER_KW + " kW, got: " + powerKw);
        }
    }

    @Override
    public String toString() {
        return getClass().getSimpleName()
                + "[id=" + getId()
                + ", name=" + getName()
                + ", ratedPowerKw=" + String.format("%.3f", ratedPowerKw)
                + ", critical=" + isCritical()
                + ", active=" + isActive()
                + "]";
    }
}
