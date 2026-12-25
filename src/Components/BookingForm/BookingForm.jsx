"use client";

import React, { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import divisionsData from "../../../public/data/division.json";
import locationsData from "../../../public/data/locations.json";
import { startCheckout } from "@/actions/server/order";
import {
    MAX_BOOKING_HOURS,
    MIN_BOOKING_HOURS,
    calculateBookingPrice,
} from "@/lib/booking";
import toast from "react-hot-toast";

const BookingForm = ({ service, savedAddresses = [] }) => {
    const { data: session } = useSession();
    const [durationInput, setDurationInput] = useState("1");
    const [division, setDivision] = useState("");
    const [district, setDistrict] = useState("");
    const [city, setCity] = useState("");
    const [area, setArea] = useState("");
    const [savedAddressId, setSavedAddressId] = useState("");
    const [bookingDate, setBookingDate] = useState("");
    const [startTime, setStartTime] = useState("");
    const [loading, setLoading] = useState(false);

    const duration = Number(durationInput);
    const isDurationValid =
        durationInput !== "" &&
        Number.isInteger(duration) &&
        duration >= MIN_BOOKING_HOURS &&
        duration <= MAX_BOOKING_HOURS;
    const price = isDurationValid
        ? calculateBookingPrice(duration, service.pricePerHour) ?? 0
        : 0;

    const filteredDistricts = useMemo(() => {
        if (!division) return [];
        return locationsData
            .filter((loc) => loc.region === division)
            .map((loc) => loc.district);
    }, [division]);

    const filteredCities = useMemo(() => {
        if (!division || !district) return [];
        return locationsData
            .filter((loc) => loc.region === division && loc.district === district)
            .map((loc) => loc.city);
    }, [division, district]);

    const filteredAreas = useMemo(() => {
        if (!division || !district || !city) return [];
        return locationsData
            .filter(
                (loc) =>
                    loc.region === division &&
                    loc.district === district &&
                    loc.city === city
            )
            .flatMap((loc) => loc.covered_area);
    }, [division, district, city]);

    const selectSavedAddress = (id) => {
        setSavedAddressId(id);
        const address = savedAddresses.find((entry) => entry.id === id);
        if (!address) return;
        setDivision(address.division);
        setDistrict(address.district);
        setCity(address.city);
        setArea(address.area);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isDurationValid) {
            toast.error("Please enter a valid duration between 1 and 168 hours");
            return;
        }

        if (!division || !district || !city || !area) {
            toast.error("Please select a complete location");
            return;
        }

        if (!bookingDate || !startTime) {
            toast.error("Choose a care date and start time");
            return;
        }

        const scheduledAt = new Date(`${bookingDate}T${startTime}:00+06:00`);
        if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + 60 * 60 * 1000) {
            toast.error("Choose a time at least one hour from now");
            return;
        }

        const bookingData = {
            serviceId: service._id,
            duration,
            division,
            district,
            city,
            area,
            scheduledAt: scheduledAt.toISOString(),
        };

        try {
            setLoading(true);
            const res = await startCheckout(bookingData);

            if (!res?.success) {
                toast.error(res?.error || "Service booking failed");
                return;
            }

            if (!res.checkoutUrl) {
                toast.error("Checkout could not be started");
                return;
            }
            window.location.assign(res.checkoutUrl);
        } catch (error) {
            console.error("Booking failed", error);
            toast.error("Service booking failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="care-card mx-auto grid max-w-5xl gap-8 p-5 sm:p-8 lg:grid-cols-[1.1fr_.9fr]"
        >
            <div className="flex flex-col gap-5">
            <div>
                {savedAddresses.length ? <div className="mb-4"><label htmlFor="booking-saved-location" className="mb-2 block text-sm font-semibold text-slate-700">Use a saved care location</label><select id="booking-saved-location" className="care-field" value={savedAddressId} onChange={(event) => selectSavedAddress(event.target.value)}><option value="">Choose or enter a new location</option>{savedAddresses.map((address) => <option key={address.id} value={address.id}>{address.label} — {address.area}, {address.city}</option>)}</select></div> : null}
            </div>

            <div>
                <p className="care-kicker">Your care request</p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">Choose when and where</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">We’ll check that a verified caregiver can cover this service, area, and time before payment.</p>
            </div>
            <div>
                <label htmlFor="booking-service" className="block text-sm font-medium text-gray-700 mb-2">Service Name</label>
                <input
                    id="booking-service"
                    type="text"
                    value={service.service_name}
                    readOnly
                    className="care-field bg-slate-50"
                />
            </div>

            <div>
                <label htmlFor="booking-name" className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                    id="booking-name"
                    type="text"
                    value={session?.user?.name || ""}
                    readOnly
                    className="care-field bg-slate-50"
                />
            </div>

            <div>
                <label htmlFor="booking-email" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                    id="booking-email"
                    type="email"
                    value={session?.user?.email || ""}
                    readOnly
                    className="care-field bg-slate-50"
                />
            </div>

            <div>
                <label htmlFor="booking-duration" className="block text-sm font-medium text-gray-700 mb-2">Duration (hours)</label>
                <input
                    id="booking-duration"
                    type="number"
                    min={MIN_BOOKING_HOURS}
                    max={MAX_BOOKING_HOURS}
                    step={1}
                    required
                    value={durationInput}
                    onChange={(e) => setDurationInput(e.target.value)}
                    className="care-field"
                />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="booking-date" className="mb-2 block text-sm font-semibold text-slate-700">Care date</label>
                    <input id="booking-date" type="date" required value={bookingDate} onChange={(event) => setBookingDate(event.target.value)} min={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())} className="care-field" />
                    <p className="mt-1 text-xs text-slate-500">Times are shown in Bangladesh time.</p>
                </div>
                <div>
                    <label htmlFor="booking-time" className="mb-2 block text-sm font-semibold text-slate-700">Start time</label>
                    <input id="booking-time" type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)} className="care-field" />
                    <p className="mt-1 text-xs text-slate-500">Choose a time at least one hour ahead.</p>
                </div>
            </div>

            <div>
                <label htmlFor="booking-price" className="block text-sm font-medium text-gray-700 mb-2">Price</label>
                <input
                    id="booking-price"
                    type="number"
                    value={price}
                    readOnly
                    className="care-field bg-slate-50"
                />
                <p className="mt-1 text-xs text-gray-500">Final price is recalculated by the server when booking.</p>
            </div>

            <div>
                <label htmlFor="booking-division" className="block text-sm font-medium text-gray-700 mb-2">Division</label>
                <select
                    id="booking-division"
                    value={division}
                    required
                    onChange={(e) => {
                        setDivision(e.target.value);
                        setDistrict("");
                        setCity("");
                        setArea("");
                    }}
                    className="care-field"
                >
                    <option value="">Select Division</option>
                    {
                        divisionsData.map((div) => (
                            <option key={div} value={div}>{div}</option>
                        ))
                    }
                </select>
            </div>

            <div>
                <label htmlFor="booking-district" className="block text-sm font-medium text-gray-700 mb-2">District</label>
                <select
                    id="booking-district"
                    value={district}
                    required
                    onChange={(e) => {
                        setDistrict(e.target.value);
                        setCity("");
                        setArea("");
                    }}
                    disabled={!division}
                    className="care-field"
                >
                    <option value="">Select District</option>
                    {
                        filteredDistricts.map((d) => (
                            <option key={d} value={d}>{d}</option>
                        ))
                    }
                </select>
            </div>

            <div>
                <label htmlFor="booking-city" className="block text-sm font-medium text-gray-700 mb-2">City</label>
                <select
                    id="booking-city"
                    value={city}
                    required
                    onChange={(e) => {
                        setCity(e.target.value);
                        setArea("");
                    }}
                    disabled={!district}
                    className="care-field"
                >
                    <option value="">Select City</option>
                    {
                        filteredCities.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))
                    }
                </select>
            </div>

            <div>
                <label htmlFor="booking-area" className="block text-sm font-medium text-gray-700 mb-2">Area</label>
                <select
                    id="booking-area"
                    value={area}
                    required
                    onChange={(e) => setArea(e.target.value)}
                    disabled={!city}
                    className="care-field"
                >
                    <option value="">Select Area</option>
                    {
                        filteredAreas.map((a) => (
                            <option key={a} value={a}>{a}</option>
                        ))
                    }
                </select>
            </div>
            </div>
            <aside className="flex flex-col rounded-3xl bg-[#f7f2e8] p-6 sm:p-7">
                <p className="care-kicker">Booking summary</p>
                <h3 className="mt-2 text-xl font-semibold text-[#142b3d]">{service.service_name}</h3>
                <p className="mt-2 text-sm text-slate-600">{service.category}</p>
                <div className="my-6 border-t border-[#ded8cd]" />
                <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
                    <span>{duration} {duration === 1 ? "hour" : "hours"} × ৳{service.pricePerHour}/hr</span>
                    <strong className="text-lg text-slate-900">৳{price}</strong>
                </div>
                <div className="mt-5 rounded-2xl bg-white/80 p-4 text-sm leading-6 text-slate-600">
                    The final total is calculated by Care.IO. Your booking is not confirmed until Stripe verifies the payment.
                </div>
                <button disabled={loading} type="submit" className="care-primary mt-auto w-full">
                    {loading ? "Opening secure checkout…" : "Continue to secure payment"}
                </button>
                <p className="mt-3 text-center text-xs text-slate-500">Secure test-mode payment with Stripe Checkout</p>
            </aside>
        </form>
    );
};

export default BookingForm;
