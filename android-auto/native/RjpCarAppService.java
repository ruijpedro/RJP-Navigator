package pt.rjp.navigator;

import android.content.Context;
import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Looper;
import android.content.SharedPreferences;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.Session;
import androidx.car.app.SessionInfo;
import androidx.car.app.model.Action;
import androidx.car.app.model.Header;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.MessageTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.SearchTemplate;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Template;
import androidx.car.app.validation.HostValidator;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Android Auto POI. Preferir acesso rodoviário validado; coordenadas do ativo exigem aviso explícito. A condução é delegada numa app de navegação.
 */
public final class RjpCarAppService extends CarAppService {
    @NonNull
    @Override
    public HostValidator createHostValidator() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
        }
        return new HostValidator.Builder(this)
                .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample)
                .build();
    }

    @NonNull
    @Override
    public Session onCreateSession(@NonNull SessionInfo sessionInfo) {
        return new Session() {
            @NonNull
            @Override
            public Screen onCreateScreen(@NonNull Intent intent) {
                return new HomeScreen(getCarContext());
            }
        };
    }


    private static JSONArray inventory(CarContext c, String type) {
        try (java.io.InputStream in = c.getAssets().open("rjp-inventory/"+type+".json")) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n;
            while ((n=in.read(buf))!=-1) out.write(buf,0,n);
            return new JSONArray(out.toString("UTF-8"));
        } catch(Exception e) { return new JSONArray(); }
    }

    private static final class PositionScreen extends Screen {
        private Location fix;
        private LocationManager manager;
        private boolean running;
        private final LocationListener listener = value -> {fix=value;invalidate();};
        PositionScreen(CarContext c){
            super(c);
            getLifecycle().addObserver(new DefaultLifecycleObserver(){
                @Override public void onStart(@NonNull LifecycleOwner owner){running=true;start();}
                @Override public void onStop(@NonNull LifecycleOwner owner){running=false;if(manager!=null)manager.removeUpdates(listener);}
            });
        }
        private boolean allowed(){
            CarContext c=getCarContext();
            return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED ||
                c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;
        }
        private void start(){
            if(!running||!allowed())return;
            manager=(LocationManager)getCarContext().getSystemService(Context.LOCATION_SERVICE);
            if(manager==null)return;
            manager.removeUpdates(listener);
            for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}){
                try{if(manager.isProviderEnabled(provider))manager.requestLocationUpdates(provider,5000L,15f,listener,Looper.getMainLooper());}catch(RuntimeException ignored){}
            }
            invalidate();
        }
        @NonNull @Override public Template onGetTemplate(){
            String message=!allowed()?"Autoriza a localização para consultar a posição.":fix==null?"A aguardar posição GPS.":"GPS: "+String.format(Locale.US,"%.6f, %.6f",fix.getLatitude(),fix.getLongitude())+" · precisão ±"+Math.round(fix.getAccuracy())+" m";
            if(fix!=null&&android.os.SystemClock.elapsedRealtimeNanos()-fix.getElapsedRealtimeNanos()>30000000000L)message="Posição antiga. A aguardar novo sinal GPS.";
            MessageTemplate.Builder b=new MessageTemplate.Builder(message).setHeader(new Header.Builder().setTitle("Posição atual").setStartHeaderAction(Action.BACK).build());
            if(!allowed())b.addAction(new Action.Builder().setTitle("Autorizar GPS").setOnClickListener(()->getCarContext().requestPermissions(java.util.Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION),(granted,rejected)->{start();invalidate();})).build());
            else b.addAction(new Action.Builder().setTitle("Atualizar").setOnClickListener(()->{fix=null;start();invalidate();}).build());
            return b.build();
        }
    }
    private static final class HomeScreen extends Screen {
        HomeScreen(CarContext c){super(c);}
        @NonNull @Override public Template onGetTemplate(){
            ItemList.Builder b=new ItemList.Builder();
            b.addItem(new Row.Builder().setTitle("Posição atual").addText("GPS do dispositivo").setOnClickListener(()->getScreenManager().push(new PositionScreen(getCarContext()))).build());
            b.addItem(new Row.Builder().setTitle("Edifícios").addText("Consultar por PK ou designação").setOnClickListener(()->getScreenManager().push(new InventoryScreen(getCarContext(),"EDF"))).build());
            b.addItem(new Row.Builder().setTitle("Passagens de nível").addText("Consultar por PK").setOnClickListener(()->getScreenManager().push(new InventoryScreen(getCarContext(),"PN"))).build());
            b.addItem(new Row.Builder().setTitle("Acessos rodoviários").addText("Navegar para acessos confirmados").setOnClickListener(()->getScreenManager().push(new AccessScreen(getCarContext()))).build());
            b.addItem(new Row.Builder().setTitle("Pesquisar acesso").setOnClickListener(()->getScreenManager().push(new AccessSearchScreen(getCarContext()))).build());
            return new ListTemplate.Builder().setHeader(new Header.Builder().setTitle("RJP Navigator Auto").setStartHeaderAction(Action.APP_ICON).build()).setSingleList(b.build()).build();
        }
    }
    private static final class InventoryScreen extends Screen {
        private final String type; private final JSONArray data; private String query="";
        InventoryScreen(CarContext c,String type){super(c);this.type=type;data=inventory(c,type);}
        @NonNull @Override public Template onGetTemplate(){
            ItemList.Builder b=new ItemList.Builder();
            int limit=getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST);
            int count=0;
            for(int i=0;i<data.length()&&count<limit;i++){
                JSONObject a=data.optJSONObject(i);if(a==null)continue;
                String pk=a.optString("pk","").replace('+',',').replace('.',',');
                String name=a.optString("nome",type);
                if(!(pk+" "+name).toLowerCase(Locale.ROOT).contains(query))continue;
                b.addItem(new Row.Builder().setTitle(type+" · PK "+pk).addText(name).setOnClickListener(()->{for(Access access:readConfirmed(getCarContext())){if(access.title.replace('+',',').replace('.',',').equals("Linha do Oeste · PK "+pk)){navigate(getCarContext(),access.lat,access.lng);return;}}getScreenManager().push(new AssetDetailScreen(getCarContext(),pk,name,a));}).build());count++;
            }
            b.setNoItemsMessage("Sem ativos correspondentes");
            return new SearchTemplate.Builder(new SearchTemplate.SearchCallback(){
                @Override public void onSearchTextChanged(@NonNull String text){query=text.trim().toLowerCase(Locale.ROOT).replace('+',',').replace('.',',');invalidate();}
                @Override public void onSearchSubmitted(@NonNull String text){onSearchTextChanged(text);}
            }).setHeaderAction(Action.BACK).setSearchHint(type+" · PK ou nome").setInitialSearchText(query).setItemList(b.build()).build();
        }
    }
    private static final class AssetDetailScreen extends Screen {
        private final String pk,name; private final JSONObject asset;
        AssetDetailScreen(CarContext c,String pk,String name,JSONObject asset){super(c);this.pk=pk;this.name=name;this.asset=asset;}
        @NonNull @Override public Template onGetTemplate(){
            MessageTemplate.Builder b=new MessageTemplate.Builder(name+" · Linha do Oeste · PK "+pk).setHeader(new Header.Builder().setTitle("Ativo ferroviário").setStartHeaderAction(Action.BACK).build());
            for(Access a:readConfirmed(getCarContext())){
                if(a.title.replace('+',',').replace('.',',').equals("Linha do Oeste · PK "+pk)){
                    b.addAction(new Action.Builder().setTitle("Navegar").setOnClickListener(()->{
                        try{getCarContext().startCarApp(new Intent(CarContext.ACTION_NAVIGATE,Uri.parse(String.format(Locale.US,"geo:0,0?q=%.7f,%.7f",a.lat,a.lng))));}catch(Exception e){androidx.car.app.CarToast.makeText(getCarContext(),"Navegação indisponível",androidx.car.app.CarToast.LENGTH_SHORT).show();}
                    }).build());return b.build();
                }
            }
            double lat=asset.optDouble("lat",Double.NaN),lng=asset.optDouble("lng",Double.NaN);
            boolean valid=Double.isFinite(lat)&&Double.isFinite(lng)&&lat>=36&&lat<=43&&lng>=-10&&lng<=-6;
            MessageTemplate.Builder detail=new MessageTemplate.Builder("PK "+pk+" · "+(valid?(asset.optBoolean("estimated",true)?"Localização estimada":"Localização do ativo")+". Acesso rodoviário não validado. Respeitar a sinalização e não entrar na via.":"Localização indisponível")).setHeader(new Header.Builder().setTitle("Ativo ferroviário").setStartHeaderAction(Action.BACK).build());
            if(valid)detail.addAction(new Action.Builder().setTitle("Navegar").setOnClickListener(()->navigate(getCarContext(),lat,lng)).build());
            return detail.build();
        }
    }
    private static void navigate(CarContext c,double lat,double lng){
        try{c.startCarApp(new Intent(CarContext.ACTION_NAVIGATE,Uri.parse(String.format(Locale.US,"geo:0,0?q=%.7f,%.7f",lat,lng))));}
        catch(Exception e){androidx.car.app.CarToast.makeText(c,"Navegação indisponível",androidx.car.app.CarToast.LENGTH_SHORT).show();}
    }
    private static final class Access {
        final String title, subtitle;
        final double lat, lng;
        Access(String title, String subtitle, double lat, double lng) {
            this.title = title; this.subtitle = subtitle; this.lat = lat; this.lng = lng;
        }
    }

    private static List<Access> readConfirmed(Context context) {
        List<Access> output = new ArrayList<>();
        String json = context.getSharedPreferences("rjp_car_accesses", Context.MODE_PRIVATE)
                .getString("items", "[]");
        try {
            JSONArray data = new JSONArray(json);
            for (int i = 0; i < Math.min(1000, data.length()); i++) {
                JSONObject r = data.optJSONObject(i);
                if (r == null || !r.optBoolean("confirmed", false)) continue;
                double lat = r.optDouble("lat", Double.NaN), lng = r.optDouble("lng", Double.NaN);
                if (!Double.isFinite(lat) || !Double.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
                String linha = r.optString("linha", "Linha ferroviária");
                String pk = r.optString("pk", "");
                String rua = r.optString("name", "Acesso rodoviário");
                String title = pk.isEmpty() ? linha : linha + " · PK " + pk;
                output.add(new Access(title, rua, lat, lng));
            }
        } catch (Exception ignored) {
            // Nunca apresentar dados duvidosos se a cache estiver danificada.
        }
        return output;
    }

    private static Row accessRow(CarContext context, Access a) {
        return new Row.Builder().setTitle(a.title).addText(a.subtitle)
            .setOnClickListener(() -> {
                Uri uri = Uri.parse(String.format(Locale.US, "geo:0,0?q=%.7f,%.7f", a.lat, a.lng));
                try { context.startCarApp(new Intent(CarContext.ACTION_NAVIGATE, uri)); }
                catch (Exception ignored) {
                    androidx.car.app.CarToast.makeText(context, "Navegação indisponível", androidx.car.app.CarToast.LENGTH_SHORT).show();
                }
            }).build();
    }
    private static final class AccessSearchScreen extends Screen {
        private String query = "";
        AccessSearchScreen(CarContext context) { super(context); }
        @NonNull @Override public Template onGetTemplate() {
            ItemList.Builder list = new ItemList.Builder();
            int limit = getCarContext().getCarService(ConstraintManager.class)
                .getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST);
            int count = 0;
            for (Access a : readConfirmed(getCarContext())) {
                if (!(a.title+" "+a.subtitle).toLowerCase(Locale.ROOT).contains(query)) continue;
                if (count++ >= limit) break;
                list.addItem(accessRow(getCarContext(), a));
            }
            list.setNoItemsMessage("Sem acessos correspondentes");
            return new SearchTemplate.Builder(new SearchTemplate.SearchCallback() {
                @Override public void onSearchTextChanged(@NonNull String text) {
                    query = text.trim().toLowerCase(Locale.ROOT); invalidate();
                }
                @Override public void onSearchSubmitted(@NonNull String text) {
                    query = text.trim().toLowerCase(Locale.ROOT); invalidate();
                }
            }).setHeaderAction(Action.BACK).setSearchHint("Linha, PK ou acesso")
              .setInitialSearchText(query).setItemList(list.build()).build();
        }
    }

    private static final class AccessScreen extends Screen {
        private final SharedPreferences preferences;
        private List<Access> cached = new ArrayList<>();
        private Location location;
        private LocationManager manager;
        private final LocationListener gpsListener = fix -> { location = fix; invalidate(); };
        private void startGPS() {
            CarContext c = getCarContext();
            if (c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED && c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
            manager = (LocationManager)c.getSystemService(Context.LOCATION_SERVICE);
            if (manager == null) return;
            for (String provider : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                try { if (manager.isProviderEnabled(provider)) manager.requestLocationUpdates(provider, 5000L, 15f, gpsListener, Looper.getMainLooper()); } catch (RuntimeException ignored) {}
            }
        }
        private final SharedPreferences.OnSharedPreferenceChangeListener listener =
                (prefs, key) -> {
                    if ("items".equals(key)) {
                        cached = readConfirmed(getCarContext());
                        invalidate();
                    }
                };
        AccessScreen(@NonNull CarContext context) {
            super(context);
            preferences = context.getSharedPreferences("rjp_car_accesses", Context.MODE_PRIVATE);
            cached = readConfirmed(context);
            getLifecycle().addObserver(new DefaultLifecycleObserver() {
                @Override public void onStart(@NonNull LifecycleOwner owner) {
                    preferences.registerOnSharedPreferenceChangeListener(listener);
                    startGPS();
                    cached = readConfirmed(getCarContext());
                    invalidate();
                }
                @Override public void onStop(@NonNull LifecycleOwner owner) {
                    preferences.unregisterOnSharedPreferenceChangeListener(listener);
                    if (manager != null) manager.removeUpdates(gpsListener);
                }
            });
        }
        private float distance(Access a) {
            float[] result = new float[1];
            Location.distanceBetween(location.getLatitude(), location.getLongitude(), a.lat, a.lng, result);
            return result[0];
        }
        @NonNull @Override
        public Template onGetTemplate() {
            List<Access> data = new ArrayList<>(cached);
            if (location != null) data.sort((a,b) -> Float.compare(distance(a), distance(b)));
            if (data.isEmpty()) {
                return new MessageTemplate.Builder(
                    "Ainda não existem acessos rodoviários confirmados. Os acessos guardados ficam disponíveis offline."
                ).setHeader(new Header.Builder()
                        .setTitle("RJP Navigator Auto")
                        .setStartHeaderAction(Action.BACK).build()).build();
            }
            ItemList.Builder list = new ItemList.Builder();
            int limit = getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST);
            for (int i = 0; i < Math.min(data.size(), limit); i++) {
                Access a = data.get(i);
                list.addItem(new Row.Builder()
                        .setTitle(a.title)
                        .addText(location == null ? a.subtitle : a.subtitle + " · " + String.format(Locale.US, "%.1f km", distance(a)/1000f))
                        .setOnClickListener(() -> {
                            Uri uri = Uri.parse(String.format(Locale.US, "geo:0,0?q=%.7f,%.7f", a.lat, a.lng));
                            try {
                                getCarContext().startCarApp(new Intent(CarContext.ACTION_NAVIGATE, uri));
                            } catch (Exception ignored) {
                                // O Android Auto pode não ter uma app de navegação compatível.
                            }
                        }).build());
            }
            return new ListTemplate.Builder()
                    .setHeader(new Header.Builder()
                            .setTitle("Acessos rodoviários")
                            .setStartHeaderAction(Action.BACK).build())
                    .addAction(new Action.Builder().setTitle("Pesquisar").setOnClickListener(() ->
                        getScreenManager().push(new AccessSearchScreen(getCarContext()))).build())
                    .setSingleList(list.build())
                    .build();
        }
    }
}
