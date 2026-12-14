package cl.inacap.gastoia.util;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** Preparación de las fotos: copia, reducción de tamaño y rotación según EXIF. */
public final class ImageUtils {
    private ImageUtils() {}

    private static final int MAX_SIDE = 2000;

    public static File newImageFile(Context context) {
        File dir = new File(context.getCacheDir(), "comprobantes");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, "boleta_" + System.currentTimeMillis() + ".jpg");
    }

    /** Copia una imagen elegida de la galería a un archivo propio de la app. */
    public static File copyToCache(Context context, Uri source) throws Exception {
        File out = newImageFile(context);
        try (InputStream in = context.getContentResolver().openInputStream(source);
             OutputStream os = new FileOutputStream(out)) {
            if (in == null) throw new IllegalStateException("No se pudo abrir la imagen");
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
        }
        return out;
    }

    /**
     * Deja la foto derecha y con máximo 2000 px por lado (suficiente para el OCR y liviana en memoria).
     * Sobrescribe el mismo archivo.
     */
    public static void normalize(File file) throws Exception {
        Bitmap bmp = decodeSampled(file.getAbsolutePath(), MAX_SIDE);
        if (bmp == null) throw new IllegalStateException("La imagen no es válida");
        bmp = scaleDown(bmp, MAX_SIDE);
        try (OutputStream os = new FileOutputStream(file)) {
            bmp.compress(Bitmap.CompressFormat.JPEG, 90, os);
        }
        bmp.recycle();
    }

    /** Miniatura para mostrar en pantalla. */
    public static Bitmap thumbnail(String path, int maxSide) {
        try {
            Bitmap b = decodeSampled(path, maxSide);
            return b == null ? null : scaleDown(b, maxSide);
        } catch (Exception e) {
            return null;
        }
    }

    private static Bitmap decodeSampled(String path, int maxSide) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(path, o);
        int sample = 1;
        while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2;
        o = new BitmapFactory.Options();
        o.inSampleSize = sample;
        Bitmap bmp = BitmapFactory.decodeFile(path, o);
        if (bmp == null) return null;
        int rotation = rotationOf(path);
        if (rotation != 0) {
            Matrix m = new Matrix();
            m.postRotate(rotation);
            Bitmap r = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            if (r != bmp) bmp.recycle();
            bmp = r;
        }
        return bmp;
    }

    private static Bitmap scaleDown(Bitmap bmp, int maxSide) {
        int side = Math.max(bmp.getWidth(), bmp.getHeight());
        if (side <= maxSide) return bmp;
        float f = maxSide / (float) side;
        Bitmap s = Bitmap.createScaledBitmap(bmp, Math.round(bmp.getWidth() * f), Math.round(bmp.getHeight() * f), true);
        if (s != bmp) bmp.recycle();
        return s;
    }

    private static int rotationOf(String path) {
        try {
            int o = new ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            switch (o) {
                case ExifInterface.ORIENTATION_ROTATE_90: return 90;
                case ExifInterface.ORIENTATION_ROTATE_180: return 180;
                case ExifInterface.ORIENTATION_ROTATE_270: return 270;
                default: return 0;
            }
        } catch (Exception e) {
            return 0;
        }
    }
}
