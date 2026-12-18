"use client";

import { useState, type FormEvent } from "react";
import { Building2, User, X } from "lucide-react";
import {
  CUSTOMER_TYPE_LABELS,
  CUSTOMER_TYPES,
  type CustomerDTO,
  type CustomerType,
} from "@/modules/crm/crm.types";

export interface CustomerFormValues {
  customerType: CustomerType;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  notes: string;
}

interface CustomerFormModalProps {
  mode: "create" | "edit";
  initialCustomer?: CustomerDTO;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: CustomerFormValues) => Promise<void>;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  website?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[0-9()\s.-]{6,30}$/;
const WEBSITE_REGEX =
  /^(https?:\/\/)?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(:\d+)?(\/[^\s]*)?$/;

export function CustomerFormModal({
  mode,
  initialCustomer,
  submitting,
  onClose,
  onSubmit,
}: CustomerFormModalProps) {
  const [customerType, setCustomerType] = useState<CustomerType>(
    initialCustomer?.customerType ?? "company"
  );
  const [name, setName] = useState(initialCustomer?.name ?? "");
  const [companyName, setCompanyName] = useState(
    initialCustomer?.companyName ?? ""
  );
  const [contactPerson, setContactPerson] = useState(
    initialCustomer?.contactPerson ?? ""
  );
  const [email, setEmail] = useState(initialCustomer?.email ?? "");
  const [phone, setPhone] = useState(initialCustomer?.phone ?? "");
  const [mobile, setMobile] = useState(initialCustomer?.mobile ?? "");
  const [website, setWebsite] = useState(initialCustomer?.website ?? "");
  const [street, setStreet] = useState(
    initialCustomer?.street ?? initialCustomer?.address ?? ""
  );
  const [city, setCity] = useState(initialCustomer?.city ?? "");
  const [stateVal, setStateVal] = useState(initialCustomer?.state ?? "");
  const [country, setCountry] = useState(initialCustomer?.country ?? "");
  const [zipCode, setZipCode] = useState(initialCustomer?.zipCode ?? "");
  const [notes, setNotes] = useState(initialCustomer?.notes ?? "");
  const [errors, setErrors] = useState<FormErrors>({});

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!name.trim()) {
      next.name = "Customer name is required.";
    } else if (name.trim().length < 2) {
      next.name = "Customer name must be at least 2 characters.";
    }

    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      next.email = "Please enter a valid email address.";
    }

    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      next.phone = "Please enter a valid phone number.";
    }

    if (mobile.trim() && !PHONE_REGEX.test(mobile.trim())) {
      next.mobile = "Please enter a valid mobile number.";
    }

    if (website.trim() && !WEBSITE_REGEX.test(website.trim())) {
      next.website = "Please enter a valid website URL (e.g. https://acme.co).";
    }

    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    await onSubmit({
      customerType,
      name: name.trim(),
      companyName: companyName.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim(),
      phone: phone.trim(),
      mobile: mobile.trim(),
      website: website.trim(),
      street: street.trim(),
      city: city.trim(),
      state: stateVal.trim(),
      country: country.trim(),
      zipCode: zipCode.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div className="bf-modal-backdrop z-60">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === "create" ? "Add Customer" : "Edit Customer"}
            </h2>
            <p className="text-xs text-slate-500">
              {mode === "create"
                ? "Create an Individual or Company customer profile in CRM."
                : "Update customer contact, billing address, and notes."}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close customer modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          {/* Customer Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Customer Type
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:max-w-xs">
              {CUSTOMER_TYPES.map((type) => {
                const selected = customerType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCustomerType(type)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {type === "company" ? (
                      <Building2 className="h-3.5 w-3.5" />
                    ) : (
                      <User className="h-3.5 w-3.5" />
                    )}
                    <span>{CUSTOMER_TYPE_LABELS[type]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="cust-name"
                className="block text-xs font-medium text-slate-700"
              >
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="cust-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder={
                  customerType === "company"
                    ? "Acme Corporation"
                    : "Maya Lin"
                }
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.name
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.name && (
                <p className="text-xs text-rose-600">{errors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-company"
                className="block text-xs font-medium text-slate-700"
              >
                Company Name
              </label>
              <input
                id="cust-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Industries Ltd."
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="cust-contact-person"
                className="block text-xs font-medium text-slate-700"
              >
                Contact Person
              </label>
              <input
                id="cust-contact-person"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Maya Lin"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-email"
                className="block text-xs font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="cust-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) {
                    setErrors((p) => ({ ...p, email: undefined }));
                  }
                }}
                placeholder="contact@acme.com"
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.email
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.email && (
                <p className="text-xs text-rose-600">{errors.email}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="cust-phone"
                className="block text-xs font-medium text-slate-700"
              >
                Phone
              </label>
              <input
                id="cust-phone"
                type="text"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) {
                    setErrors((p) => ({ ...p, phone: undefined }));
                  }
                }}
                placeholder="+1 555-0140"
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.phone
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.phone && (
                <p className="text-xs text-rose-600">{errors.phone}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-mobile"
                className="block text-xs font-medium text-slate-700"
              >
                Mobile
              </label>
              <input
                id="cust-mobile"
                type="text"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (errors.mobile) {
                    setErrors((p) => ({ ...p, mobile: undefined }));
                  }
                }}
                placeholder="+1 555-0199"
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.mobile
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.mobile && (
                <p className="text-xs text-rose-600">{errors.mobile}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-website"
                className="block text-xs font-medium text-slate-700"
              >
                Website
              </label>
              <input
                id="cust-website"
                type="url"
                value={website}
                onChange={(e) => {
                  setWebsite(e.target.value);
                  if (errors.website) {
                    setErrors((p) => ({ ...p, website: undefined }));
                  }
                }}
                placeholder="https://acme.com"
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.website
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.website && (
                <p className="text-xs text-rose-600">{errors.website}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cust-street"
              className="block text-xs font-medium text-slate-700"
            >
              Street Address
            </label>
            <input
              id="cust-street"
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="450 Market St, Suite 400"
              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="cust-city"
                className="block text-xs font-medium text-slate-700"
              >
                City
              </label>
              <input
                id="cust-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="San Francisco"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-state"
                className="block text-xs font-medium text-slate-700"
              >
                State
              </label>
              <input
                id="cust-state"
                type="text"
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                placeholder="CA"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-zip"
                className="block text-xs font-medium text-slate-700"
              >
                ZIP / Postal Code
              </label>
              <input
                id="cust-zip"
                type="text"
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value)}
                placeholder="94105"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cust-country"
                className="block text-xs font-medium text-slate-700"
              >
                Country
              </label>
              <input
                id="cust-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United States"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cust-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Notes
            </label>
            <textarea
              id="cust-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Account preferences, billing contacts, or internal notes..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
            >
              {submitting
                ? mode === "create"
                  ? "Creating..."
                  : "Saving..."
                : mode === "create"
                  ? "Save Customer"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
