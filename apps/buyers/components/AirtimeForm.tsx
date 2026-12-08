"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AIRTIME_MAX, AIRTIME_NETWORK_KEYS, NETWORKS, cedi, checkPhone, type NetworkKey, type NetworkSwitches } from "@/lib/catalog";
import { placeOrder } from "@/lib/checkout";
import { NetworkPicker } from "./NetworkPicker";
import { PayButtons, submittedMethod } from "./PayButtons";
import { PhoneField } from "./PhoneField";
import { useToast } from "./Toast";

const LABELS: Record<NetworkKey, string> = { mtn: "MTN", at: "AT (AirtelTigo)", telecel: "Telecel", at_bigtime: "AT BigTime" };

function detectAirtimeNetwork(phone: string): NetworkKey | null {
  if (phone.length < 3) return null;
  return AIRTIME_NETWORK_KEYS.find((key) => NETWORKS[key].prefixes.includes(phone.slice(0, 3))) ?? null;
}

export function AirtimeForm({ networksOn, inStock }: { networksOn: NetworkSwitches; inStock: NetworkSwitches }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [network, setNetwork] = useState<NetworkKey | null>(null);
  const [allNetworks, setAllNetworks] = useState(false);
  const [networkOverride, setNetworkOverride] = useState<NetworkKey | "">("");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ amount: "", phone: "", network: "" });
  const amountRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const detectedNetwork = detectAirtimeNetwork(phone);
  const orderNetwork = allNetworks ? (networkOverride || detectedNetwork) : network;

  function chooseNetwork(key: NetworkKey) {
    setNetwork(key);
    setAllNetworks(false);
    setNetworkOverride("");
    setErrors((current) => ({ ...current, network: "" }));
  }

  function chooseAllNetworks() {
    setNetwork(null);
    setAllNetworks(true);
    setNetworkOverride("");
    setErrors((current) => ({ ...current, network: "" }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!orderNetwork) {
      setErrors((current) => ({ ...current, network: "Choose the network for this number." }));
      return;
    }

    const amt = Number(amount);
    if (!amt || amt < 1 || amt > AIRTIME_MAX) {
      setErrors((x) => ({ ...x, amount: `Enter an amount between GHS1 and GHS${AIRTIME_MAX}.` }));
      amountRef.current?.focus();
      return;
    }

    const r = checkPhone(phone, orderNetwork);
    if (!r.ok) {
      setErrors((x) => ({ ...x, phone: r.msg }));
      phoneRef.current?.focus();
      return;
    }

    const method = submittedMethod(e);
    setBusy(true);
    const result = await placeOrder({ type: "airtime", network: orderNetwork, amount: amt, phone }, method);
    if (!result.ok) {
      setBusy(false);
      toast(result.error);
      return;
    }
    if (result.redirecting) return;

    setBusy(false);
    toast(`Order placed: ${cedi(amt)} airtime to ${phone}.`);
    router.refresh();
    setNetwork(null);
    setAllNetworks(false);
    setNetworkOverride("");
    setAmount("");
    setPhone("");
  }

  return (
    <form className="buy-form buy-form--picker" data-net={orderNetwork ?? undefined} onSubmit={onSubmit} noValidate>
      <NetworkPicker
        value={network}
        onChange={chooseNetwork}
        labels={LABELS}
        networksOn={networksOn}
        keys={AIRTIME_NETWORK_KEYS}
        outOfStock={AIRTIME_NETWORK_KEYS.filter((key) => !inStock[key])}
        includeAllNetworks
        allNetworksSelected={allNetworks}
        onSelectAllNetworks={chooseAllNetworks}
      />

      {(network || allNetworks) && (
        <div className="form-steps" key={allNetworks ? "all" : network}>
          <div className="field">
            <label htmlFor="airtimeAmount">Enter Airtime Amount (Max GHS{AIRTIME_MAX})</label>
            <input
              ref={amountRef}
              id="airtimeAmount"
              type="number"
              min={1}
              max={AIRTIME_MAX}
              step={0.5}
              inputMode="decimal"
              placeholder="e.g. 20"
              value={amount}
              className={errors.amount ? "is-invalid" : undefined}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((x) => ({ ...x, amount: "" }));
              }}
            />
            <small className={`field__hint${errors.amount ? " is-error" : ""}`}>{errors.amount}</small>
          </div>

          <PhoneField
            ref={phoneRef}
            id="airtimePhone"
            value={phone}
            network={allNetworks ? null : network}
            note="Airtime will be sent to this number"
            error={errors.phone}
            onChange={(v) => {
              setPhone(v);
              setNetworkOverride("");
              setErrors((current) => ({ ...current, phone: "", network: "" }));
            }}
          />

          {allNetworks && (
            <div className="field">
              <label htmlFor="airtimeNetwork">Network for this number</label>
              <select
                id="airtimeNetwork"
                value={networkOverride || detectedNetwork || ""}
                aria-invalid={Boolean(errors.network)}
                onChange={(event) => {
                  setNetworkOverride(event.target.value as NetworkKey | "");
                  setErrors((current) => ({ ...current, network: "" }));
                }}
              >
                <option value="">Select a network</option>
                {AIRTIME_NETWORK_KEYS.filter((key) => networksOn[key] && inStock[key]).map((key) => (
                  <option key={key} value={key}>{LABELS[key]}</option>
                ))}
              </select>
              <small className={`field__hint${errors.network ? " is-error" : ""}`}>
                {errors.network || "Auto-detected from the number. Change it if the number was ported."}
              </small>
            </div>
          )}

          <PayButtons label="Buy Airtime" busy={busy} />
        </div>
      )}
    </form>
  );
}
