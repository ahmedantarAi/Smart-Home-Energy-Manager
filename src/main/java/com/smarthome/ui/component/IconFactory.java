package com.smarthome.ui.component;

import javafx.scene.Node;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.paint.Paint;
import javafx.scene.shape.SVGPath;

public final class IconFactory {

    private IconFactory() {
    }

    public static final String PATH_SUN =
            "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z " +
            "M12 1v2.5 M12 20.5V23 M4.22 4.22l1.77 1.77 M18.01 18.01l1.77 1.77 " +
            "M1 12h2.5 M20.5 12H23 M4.22 19.78l1.77-1.77 M18.01 5.99l1.77-1.77";

    public static final String PATH_CLOUD =
            "M6.5 19h11a4.5 4.5 0 0 0 .9-8.91A6 6 0 0 0 6.8 8.3 4 4 0 0 0 6.5 19z";

    public static final String PATH_RAIN =
            "M6.5 15h11a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.6 5.8 3.6 3.6 0 0 0 6.5 15z " +
            "M8 18l-1 3 M12 18l-1 3 M16 18l-1 3";

    public static final String PATH_BATTERY =
            "M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z " +
            "M22 10v4 M6 10h6v4H6z";

    public static final String PATH_HOME =
            "M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20v-9.5z";

    public static final String PATH_GRID =
            "M13 2L4 14h7l-1 8 10-12h-7l0-8z";

    public static final String PATH_LEAF =
            "M20.5 3.5C13 3.5 5.5 7 4 15c-.4 2.2.8 4.2 2.8 4.8 4.8 1.5 12.2-1.8 13.7-11.3.2-1.7.2-3.4 0-5z " +
            "M4 20c3-3 7-6 12-8";

    public static final String PATH_PLAY =
            "M6 4l14 8-14 8V4z";

    public static final String PATH_PAUSE =
            "M6 4h4v16H6z M14 4h4v16h-4z";

    public static final String PATH_STEP =
            "M5 4l10 8-10 8V4z M17 4h3v16h-3z";

    public static final String PATH_RESET =
            "M3 12a9 9 0 1 0 2.64-6.36L3 8 M3 3v5h5";

    public static final String PATH_WARNING =
            "M12 3L2 20h20L12 3z M12 9v5 M12 17h.01";

    public static final String PATH_SETTINGS =
            "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z " +
            "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 " +
            "1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06 " +
            "a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09 " +
            "a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06 " +
            "a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 " +
            "1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9 " +
            "a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z";

    public static final String PATH_SAVE =
            "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z M17 21v-8H7v8 M7 3v5h8";

    public static final String PATH_LOAD =
            "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z";

    public static final String PATH_EXPORT =
            "M12 3v12 M7 8l5-5 5 5 M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2";

    public static final String PATH_PLUS =
            "M12 5v14 M5 12h14";

    public static final String PATH_EDIT =
            "M16.5 3.5l4 4L8 20H4v-4L16.5 3.5z";

    public static final String PATH_COPY =
            "M9 9h11v11H9z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1";

    public static final String PATH_TRASH =
            "M3 6h18 M8 6V4h8v2 M6 6l1 14h10l1-14 M10 11v6 M14 11v6";

    public static final String PATH_DASHBOARD =
            "M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z";

    public static final String PATH_APPLIANCES =
            "M7 2v5 M17 2v5 M5 7h14v5a7 7 0 0 1-14 0V7z M12 19v3";

    public static final String PATH_ANALYTICS =
            "M4 20h16 M6 16v-4 M11 16V8 M16 16v-6 M20 16V5";

    public static final String PATH_SHIELD =
            "M12 2l8 3.5v6c0 5.2-3.4 9.2-8 10.5-4.6-1.3-8-5.3-8-10.5v-6L12 2z";

    public static final String PATH_CHECK =
            "M5 12.5l4.5 4.5L19 7.5";

    public static final String PATH_CLOSE =
            "M6 6l12 12 M18 6L6 18";

    public static final String PATH_COIN =
            "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 6v12 M15 9.5c0-1.4-1.3-2.5-3-2.5s-3 1.1-3 2.5 " +
            "1.3 2 3 2.5 3 1.1 3 2.5-1.3 2.5-3 2.5-3-1.1-3-2.5";

    public static Node strokeIcon(String svgPath, double size, Paint strokeColor, double strokeWidth) {
        SVGPath path = new SVGPath();
        path.setContent(svgPath);
        path.setFill(Color.TRANSPARENT);
        path.setStroke(strokeColor);
        path.setStrokeWidth(strokeWidth);
        path.setStrokeLineCap(javafx.scene.shape.StrokeLineCap.ROUND);
        path.setStrokeLineJoin(javafx.scene.shape.StrokeLineJoin.ROUND);

        double scale = size / 24.0;
        path.setScaleX(scale);
        path.setScaleY(scale);

        StackPane box = new StackPane(path);
        box.setMinSize(size, size);
        box.setPrefSize(size, size);
        box.setMaxSize(size, size);
        box.setPickOnBounds(false);
        return box;
    }

    public static Node filledIcon(String svgPath, double size, Paint fillColor) {
        SVGPath path = new SVGPath();
        path.setContent(svgPath);
        path.setFill(fillColor);
        path.setStroke(Color.TRANSPARENT);

        double scale = size / 24.0;
        path.setScaleX(scale);
        path.setScaleY(scale);

        StackPane box = new StackPane(path);
        box.setMinSize(size, size);
        box.setPrefSize(size, size);
        box.setMaxSize(size, size);
        box.setPickOnBounds(false);
        return box;
    }

    public static Node sun(double size, Paint color) {
        return strokeIcon(PATH_SUN, size, color, 2.0);
    }

    public static Node cloud(double size, Paint color) {
        return strokeIcon(PATH_CLOUD, size, color, 2.0);
    }

    public static Node rain(double size, Paint color) {
        return strokeIcon(PATH_RAIN, size, color, 2.0);
    }

    public static Node battery(double size, Paint color) {
        return strokeIcon(PATH_BATTERY, size, color, 2.0);
    }

    public static Node home(double size, Paint color) {
        return strokeIcon(PATH_HOME, size, color, 2.0);
    }

    public static Node grid(double size, Paint color) {
        return filledIcon(PATH_GRID, size, color);
    }

    public static Node leaf(double size, Paint color) {
        return strokeIcon(PATH_LEAF, size, color, 2.0);
    }

    public static Node play(double size, Paint color) {
        return filledIcon(PATH_PLAY, size, color);
    }

    public static Node pause(double size, Paint color) {
        return filledIcon(PATH_PAUSE, size, color);
    }

    public static Node step(double size, Paint color) {
        return filledIcon(PATH_STEP, size, color);
    }

    public static Node reset(double size, Paint color) {
        return strokeIcon(PATH_RESET, size, color, 2.0);
    }

    public static Node warning(double size, Paint color) {
        return strokeIcon(PATH_WARNING, size, color, 2.0);
    }

    public static Node settings(double size, Paint color) {
        return strokeIcon(PATH_SETTINGS, size, color, 1.9);
    }

    public static Node save(double size, Paint color) {
        return strokeIcon(PATH_SAVE, size, color, 1.9);
    }

    public static Node load(double size, Paint color) {
        return strokeIcon(PATH_LOAD, size, color, 1.9);
    }

    public static Node exportIcon(double size, Paint color) {
        return strokeIcon(PATH_EXPORT, size, color, 2.0);
    }

    public static Node plus(double size, Paint color) {
        return strokeIcon(PATH_PLUS, size, color, 2.2);
    }

    public static Node edit(double size, Paint color) {
        return strokeIcon(PATH_EDIT, size, color, 2.0);
    }

    public static Node copy(double size, Paint color) {
        return strokeIcon(PATH_COPY, size, color, 2.0);
    }

    public static Node trash(double size, Paint color) {
        return strokeIcon(PATH_TRASH, size, color, 2.0);
    }

    public static Node dashboard(double size, Paint color) {
        return strokeIcon(PATH_DASHBOARD, size, color, 1.9);
    }

    public static Node appliances(double size, Paint color) {
        return strokeIcon(PATH_APPLIANCES, size, color, 1.9);
    }

    public static Node analytics(double size, Paint color) {
        return strokeIcon(PATH_ANALYTICS, size, color, 2.0);
    }

    public static Node shield(double size, Paint color) {
        return strokeIcon(PATH_SHIELD, size, color, 2.0);
    }

    public static Node check(double size, Paint color) {
        return strokeIcon(PATH_CHECK, size, color, 2.3);
    }

    public static Node close(double size, Paint color) {
        return strokeIcon(PATH_CLOSE, size, color, 2.2);
    }

    public static Node coin(double size, Paint color) {
        return strokeIcon(PATH_COIN, size, color, 1.9);
    }
}
