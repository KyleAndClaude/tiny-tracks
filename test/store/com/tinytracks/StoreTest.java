package com.tinytracks;

import android.content.ContextWrapper;
import android.content.SharedPreferences;
import com.amazon.device.iap.PurchasingService;
import com.amazon.device.iap.internal.model.*;
import com.amazon.device.iap.model.*;
import java.lang.reflect.Proxy;
import java.util.*;

/**
 * Checks Store.java against Amazon's own response classes, without a tablet. It cannot check a real purchase: use Live App Testing for that.
 * Run (sdk = the Android jar that build.sh takes, iap = Amazon's jar), with a new folder for the output:
 *   javac --release 8 -cp "$sdk:$iap" -d "$dir" amazon/src/com/tinytracks/Store.java $(find test/store -name '*.java')
 *   java -XX:+UnlockDiagnosticVMOptions -XX:-BytecodeVerificationRemote -cp "$dir:$iap:$sdk" com.tinytracks.StoreTest   (desktop Java is stricter about old class files than Android)
 */
public class StoreTest {
    static Map<String, Boolean> disk; static List<String> told; static Store store; static int n;

    static SharedPreferences prefs() {
        Object[] ed = new Object[1];
        ed[0] = Proxy.newProxyInstance(StoreTest.class.getClassLoader(), new Class<?>[] { SharedPreferences.Editor.class }, (p, m, a) -> {
            if (m.getName().equals("putBoolean")) { disk.put((String) a[0], (Boolean) a[1]); return p; }
            PurchasingService.calls.add("saved"); return true; });
        return (SharedPreferences) Proxy.newProxyInstance(StoreTest.class.getClassLoader(), new Class<?>[] { SharedPreferences.class }, (p, m, a) ->
            m.getName().equals("edit") ? ed[0] : disk.getOrDefault(a[0], (Boolean) a[1]));
    }
    static void open() { // the app starts, with whatever the tablet remembers
        PurchasingService.calls.clear(); told = new ArrayList<>();
        store = new Store(new ContextWrapper(null) { @Override public SharedPreferences getSharedPreferences(String s, int m) { return prefs(); } }, (w, v) -> told.add((w + " " + v).trim()));
        is(PurchasingService.calls, "listen", "allow pending"); PurchasingService.calls.clear();
    }
    static void fresh() { disk = new HashMap<>(); open(); }
    static void is(List<String> got, String... want) { n++; if (!got.equals(Arrays.asList(want))) throw new AssertionError("got " + got + ", wanted " + Arrays.asList(want)); }
    static void owned(boolean want) { n++; if (store.owned() != want) throw new AssertionError("owned is " + !want); }

    static Receipt receipt(String id, String sku, boolean refunded) {
        return new ReceiptBuilder().setReceiptId(id).setSku(sku).setProductType(ProductType.ENTITLED).setPurchaseDate(new Date(1000)).setCancelDate(refunded ? new Date(2000) : null).build();
    }
    static final UserData USER = new UserDataBuilder().setUserId("u").setMarketplace("GB").build();
    static void bought(PurchaseResponse.RequestStatus s, Receipt r) {
        store.onPurchaseResponse(new PurchaseResponseBuilder().setRequestId(new RequestId()).setUserData(USER).setRequestStatus(s).setReceipt(r).build());
    }
    static void updates(boolean ok, boolean more, Receipt... r) {
        store.onPurchaseUpdatesResponse(new PurchaseUpdatesResponseBuilder().setRequestId(new RequestId()).setUserData(USER).setHasMore(more).setReceipts(Arrays.asList(r))
            .setRequestStatus(ok ? PurchaseUpdatesResponse.RequestStatus.SUCCESSFUL : PurchaseUpdatesResponse.RequestStatus.FAILED).build());
    }
    static void product(boolean ok, String price) {
        Map<String, Product> m = new HashMap<>();
        if (price != null) m.put(Store.SKU, new ProductBuilder().setSku(Store.SKU).setProductType(ProductType.ENTITLED).setTitle("t").setDescription("d").setSmallIconUrl("i").setPrice(price).build());
        store.onProductDataResponse(new ProductDataResponseBuilder().setRequestId(new RequestId()).setProductData(m).setUnavailableSkus(new HashSet<String>())
            .setRequestStatus(ok ? ProductDataResponse.RequestStatus.SUCCESSFUL : ProductDataResponse.RequestStatus.FAILED).build());
    }

    public static void main(String[] x) {
        String sku = Store.SKU;
        fresh(); store.load(); is(PurchasingService.calls, "price [" + sku + "]", "updates true");
        product(true, "£1.99"); product(true, null); product(false, null); is(told, "price £1.99", "noprice", "noprice");
        // buying: saved first, then Amazon is told; and remembered next time, with no internet
        fresh(); store.buy(); owned(false); bought(PurchaseResponse.RequestStatus.SUCCESSFUL, receipt("r1", sku, false));
        is(PurchasingService.calls, "buy " + sku, "saved", "FULFILLED r1"); is(told, "owned"); owned(true);
        open(); owned(true); updates(false, false); owned(true); updates(true, false); owned(true);
        // not bought
        for (PurchaseResponse.RequestStatus s : new PurchaseResponse.RequestStatus[] { PurchaseResponse.RequestStatus.FAILED, PurchaseResponse.RequestStatus.PENDING, PurchaseResponse.RequestStatus.INVALID_SKU, PurchaseResponse.RequestStatus.NOT_SUPPORTED }) {
            fresh(); bought(s, null); owned(false); is(PurchasingService.calls);
            is(told, s == PurchaseResponse.RequestStatus.FAILED ? "failed" : s == PurchaseResponse.RequestStatus.PENDING ? "pending" : "unavailable");
        }
        fresh(); bought(PurchaseResponse.RequestStatus.SUCCESSFUL, receipt("r1", "something_else", false)); owned(false); is(told, "failed");
        fresh(); bought(PurchaseResponse.RequestStatus.ALREADY_PURCHASED, null); owned(true); is(told, "owned");
        // a parent approves later, or it was bought on another tablet
        fresh(); store.refresh(); updates(true, false, receipt("r2", sku, false)); owned(true); is(PurchasingService.calls, "updates false", "saved", "FULFILLED r2"); is(told, "owned");
        fresh(); updates(true, false); updates(true, false, receipt("r3", "something_else", false)); owned(false); is(told, "none", "none");
        // refunds, including one that was bought again, whichever part of the list it is in
        fresh(); updates(true, false, receipt("r4", sku, false)); updates(true, false, receipt("r4", sku, true)); owned(false); is(told, "owned", "lost");
        fresh(); updates(true, false, receipt("r5", sku, true), receipt("r6", sku, false)); owned(true); is(told, "owned");
        fresh(); updates(true, true, receipt("r6", sku, false)); updates(true, false, receipt("r5", sku, true)); owned(true); is(told, "owned");
        fresh(); updates(true, false, receipt("r5", sku, true)); owned(false); is(told, "none");
        System.out.println("ok: " + n + " checks");
    }
}
