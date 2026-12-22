import { listTreatsDataAction } from "@/lib/actions/treats";
import { TreatsView } from "@/components/treats/treats-view";

export default async function TreatsPage() {
  const res = await listTreatsDataAction();
  const payload = res.data ?? {
    orders: [],
    coupons: [],
    preferences: {
      vinay: {
        person_key: "vinay" as const,
        country_code: "IN",
        fav_food_drinks: "",
        diet_spice_note: "",
        wishlist_gifts: "",
        sizes_colors: "",
        delivery_note: "",
        updated_at: "",
      },
      ririn: {
        person_key: "ririn" as const,
        country_code: "ID",
        fav_food_drinks: "",
        diet_spice_note: "Halal friendly",
        wishlist_gifts: "",
        sizes_colors: "",
        delivery_note: "",
        updated_at: "",
      },
    },
    partnerCountryHint: "ID" as const,
    partnerPlaceHint: "",
    currentPerson: "vinay" as const,
    foodVouchers: [],
  };

  return <TreatsView initialData={payload} />;
}
