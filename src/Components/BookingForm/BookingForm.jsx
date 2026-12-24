"use client";

import React, { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import divisionsData from "../../../public/data/division.json";
import locationsData from "../../../public/data/locations.json";
import { postOrder } from "@/actions/server/order";
import {
    MAX_BOOKING_HOURS,
    MIN_BOOKING_HOURS,
    calculateBookingPrice,
} from "@/lib/booking";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";

const BookingForm = ({ service }) => {
    const { data: session } = useSession();
    const router = useRouter();

    const [durationInput, setDurationInput] = useState("1");
    const [division, setDivision] = useState("");
    const [district, setDistrict] = useState("");
    const [city, setCity] = useState("");
    const [area, setArea] = useState("");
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

        const bookingData = {
            serviceId: service._id,
            duration,
            division,
            district,
            city,
            area,
        };

        try {
            setLoading(true);
            const res = await postOrder(bookingData);

            if (!res?.success) {
                toast.error(res?.error || "Service booking failed");
                return;
            }

            toast.success("Service booked successfully");
            if (!res.emailSent) {
                toast("Booking saved, but the invoice email could not be sent");
            }
            router.push("/my_bookings");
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
            className="max-w-3xl mx-auto bg-white p-8 rounded-xl shadow-lg flex flex-col gap-6"
        >
            <div>
                <label htmlFor="booking-service" className="block text-sm font-medium text-gray-700 mb-2">Service Name</label>
                <input
                    id="booking-service"
                    type="text"
                    value={service.service_name}
                    readOnly
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
                />
            </div>

            <div>
                <label htmlFor="booking-name" className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                    id="booking-name"
                    type="text"
                    value={session?.user?.name || ""}
                    readOnly
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
                />
            </div>

            <div>
                <label htmlFor="booking-email" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                    id="booking-email"
                    type="email"
                    value={session?.user?.email || ""}
                    readOnly
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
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
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
            </div>

            <div>
                <label htmlFor="booking-price" className="block text-sm font-medium text-gray-700 mb-2">Price</label>
                <input
                    id="booking-price"
                    type="number"
                    value={price}
                    readOnly
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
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
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-white"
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
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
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
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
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
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                    <option value="">Select Area</option>
                    {
                        filteredAreas.map((a) => (
                            <option key={a} value={a}>{a}</option>
                        ))
                    }
                </select>
            </div>

            <button disabled={loading}
                type="submit"
                className="w-full bg-[#2563eb] font-medium py-2.5 rounded-full text-white cursor-pointer hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
                {loading ? "Confirming Booking..." : "Confirm Booking"}
            </button>
        </form>
    );
};

export default BookingForm;
