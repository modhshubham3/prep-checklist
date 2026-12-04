package app.prepchecklist;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** The two calls the pinned notification makes to the Prep server. Both are plain HTTPS with short time limits. */
final class Net {
    private Net() {}

    /** GET /api/push?pin=1&code=... : what to show. Null when the server could not be reached. */
    static JSONObject status(String origin, String code) {
        try {
            return call(origin + "/api/push?pin=1&code=" + java.net.URLEncoder.encode(code, "UTF-8"), null);
        } catch (Exception e) {
            return null;
        }
    }


    private static JSONObject call(String url, String post) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Accept", "application/json");
            if (post != null) {
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) { o.write(post.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in == null) return null;
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String line; while ((line = r.readLine()) != null) sb.append(line);
            }
            JSONObject j = new JSONObject(sb.toString());
            j.put("_http", code);
            return j;
        } finally {
            c.disconnect();
        }
    }
}
