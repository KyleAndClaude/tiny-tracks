package com.amazon.device.iap;

import android.content.Context;
import com.amazon.device.iap.model.FulfillmentResult;
import com.amazon.device.iap.model.RequestId;
import java.util.*;

/** Stands in for Amazon's own class in StoreTest, and writes down what it was asked. */
public class PurchasingService {
    public static final List<String> calls = new ArrayList<>();
    public static void registerListener(Context c, PurchasingListener l) { calls.add("listen"); }
    public static void enablePendingPurchases() { calls.add("allow pending"); }
    public static RequestId getProductData(Set<String> s) { calls.add("price " + s); return null; }
    public static RequestId getPurchaseUpdates(boolean all) { calls.add("updates " + all); return null; }
    public static RequestId purchase(String s) { calls.add("buy " + s); return null; }
    public static void notifyFulfillment(String id, FulfillmentResult r) { calls.add(r + " " + id); }
}
