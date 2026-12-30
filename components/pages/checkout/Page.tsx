import LegacyPage from "../../legacy-page";
import CheckoutServerSection from "./sections/CheckoutServerSection";
import "./checkout.css";

export default function Page() {
  return (
    <LegacyPage dark>
      <div className="ckx">
        <CheckoutServerSection />
      </div>
    </LegacyPage>
  );
}