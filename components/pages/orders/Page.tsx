import LegacyPage from "../../legacy-page";
import OrdersContent from "./OrdersContent";
import "./orders.css";

export default function Page() {
  return (
    <LegacyPage dark>
      <OrdersContent />
    </LegacyPage>
  );
}