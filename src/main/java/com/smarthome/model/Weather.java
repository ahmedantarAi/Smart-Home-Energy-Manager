package com.smarthome.model;

// weather constants and solar irradiance multipliers
public final class Weather {

    public static final String SUNNY = "SUNNY";
    public static final String CLOUDY = "CLOUDY";
    public static final String RAINY = "RAINY";

    public static final double SUNNY_MULTIPLIER = 1.00;
    public static final double CLOUDY_MULTIPLIER = 0.45;
    public static final double RAINY_MULTIPLIER = 0.15;

    private Weather() {
    }

    public static double getMultiplier(String weather) {
        if (SUNNY.equals(weather)) {
            return SUNNY_MULTIPLIER;
        } else if (CLOUDY.equals(weather)) {
            return CLOUDY_MULTIPLIER;
        } else if (RAINY.equals(weather)) {
            return RAINY_MULTIPLIER;
        }
        throw new IllegalArgumentException("Unsupported weather condition: " + weather);
    }

    public static String getDisplayName(String weather) {
        if (SUNNY.equals(weather)) {
            return "Sunny";
        } else if (CLOUDY.equals(weather)) {
            return "Cloudy";
        } else if (RAINY.equals(weather)) {
            return "Rainy";
        }
        return "Unknown";
    }

    public static boolean isValid(String weather) {
        return SUNNY.equals(weather) || CLOUDY.equals(weather) || RAINY.equals(weather);
    }

    public static String[] values() {
        return new String[] { SUNNY, CLOUDY, RAINY };
    }
}
