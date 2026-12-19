package com.smarthome.model;

// non-essential appliance shed on blackout or Eco Mode
public class NonCriticalAppliance extends Appliance {

    public NonCriticalAppliance() {
        super("NONCRIT-000", "Non-Critical Appliance", 0.1);
    }

    public NonCriticalAppliance(String id, String name, double ratedPowerKw) {
        super(id, name, ratedPowerKw);
    }

    @Override
    public boolean isCritical() {
        return false;
    }
}
