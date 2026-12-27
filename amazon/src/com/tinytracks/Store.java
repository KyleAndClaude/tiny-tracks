package com.tinytracks;

import android.content.Context;
import android.content.SharedPreferences;
import com.amazon.device.iap.PurchasingListener;
import com.amazon.device.iap.PurchasingService;
import com.amazon.device.iap.model.FulfillmentResult;
import com.amazon.device.iap.model.Product;
import com.amazon.device.iap.model.ProductDataResponse;
import com.amazon.device.iap.model.PurchaseResponse;
import com.amazon.device.iap.model.PurchaseUpdatesResponse;
import com.amazon.device.iap.model.Receipt;
import com.amazon.device.iap.model.UserDataResponse;
import java.util.Collections;

/**
 * One purchase, bought once and kept: gold and silver paint. The tablet remembers it, so it works offline.
 * It is only taken away if Amazon says that it was refunded, never because Amazon could not be reached.
 */
class Store implements PurchasingListener {
    /** Must match the SKU of the entitlement in the Amazon developer console exactly. */
    static final String SKU = "tinytracks_gold_silver_paint";

    /** What the game hears: price, noprice, owned, lost, none, pending, failed or unavailable. */
    interface Page { void tell(String what, String value); }

    private final SharedPreferences saved;
    private final Page page;
    private boolean good, refunded; // seen so far in the list of receipts, which can come in several parts

    Store(Context app, Page page) {
        saved = app.getSharedPreferences("store", Context.MODE_PRIVATE);
        this.page = page;
        PurchasingService.registerListener(app, this);
        PurchasingService.enablePendingPurchases(); // in Amazon Kids, the request goes to a parent
    }

    boolean owned() { return saved.getBoolean("paints", false); }

    /** The price, and everything ever bought: also how a purchase is restored on a new tablet. */
    void load() {
        PurchasingService.getProductData(Collections.singleton(SKU));
        PurchasingService.getPurchaseUpdates(true);
    }

    void refresh() { PurchasingService.getPurchaseUpdates(false); }

    void buy() { PurchasingService.purchase(SKU); }

    private void own(boolean yes) {
        saved.edit().putBoolean("paints", yes).commit(); // saved before Amazon is told that it was delivered
        page.tell(yes ? "owned" : "lost", "");
    }

    private static boolean ours(Receipt r) { return r != null && SKU.equals(r.getSku()); }

    @Override
    public void onProductDataResponse(ProductDataResponse r) {
        Product p = r.getRequestStatus() == ProductDataResponse.RequestStatus.SUCCESSFUL ? r.getProductData().get(SKU) : null;
        if (p != null && p.getPrice() != null) page.tell("price", p.getPrice()); else page.tell("noprice", "");
    }

    @Override
    public void onPurchaseResponse(PurchaseResponse r) {
        switch (r.getRequestStatus()) {
            case SUCCESSFUL:
                if (!ours(r.getReceipt()) || r.getReceipt().isCanceled()) { page.tell("failed", ""); break; }
                own(true);
                PurchasingService.notifyFulfillment(r.getReceipt().getReceiptId(), FulfillmentResult.FULFILLED);
                break;
            case ALREADY_PURCHASED: own(true); refresh(); break;
            case PENDING: page.tell("pending", ""); break;
            case INVALID_SKU: case NOT_SUPPORTED: page.tell("unavailable", ""); break;
            default: page.tell("failed", ""); // includes pressing Cancel
        }
    }

    @Override
    public void onPurchaseUpdatesResponse(PurchaseUpdatesResponse r) {
        if (r.getRequestStatus() != PurchaseUpdatesResponse.RequestStatus.SUCCESSFUL) { good = refunded = false; page.tell("none", ""); return; }
        for (Receipt x : r.getReceipts()) {
            if (!ours(x)) continue;
            if (x.isCanceled()) { refunded = true; continue; }
            good = true;
            own(true);
            PurchasingService.notifyFulfillment(x.getReceiptId(), FulfillmentResult.FULFILLED);
        }
        if (r.hasMore()) { refresh(); return; }
        if (refunded && !good && owned()) own(false); else if (!good) page.tell("none", "");
        good = refunded = false;
    }

    @Override public void onUserDataResponse(UserDataResponse r) { } // the game never asks who the customer is
}
