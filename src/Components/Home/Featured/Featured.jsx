import { getFeaturedServices } from "@/actions/server/service";
import ServiceCard from "@/Components/ServiceCard/ServiceCard";
import Link from "next/link";
import React from "react";

const Featured = async () => {
    let services = [];
    let loadError = false;

    try {
        services = await getFeaturedServices();
    } catch (error) {
        console.error("Failed to load featured services", error);
        loadError = true;
    }

    return (
        <section className="care-section bg-white">
            <div className="care-container">
            <div className="mb-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div><p className="care-kicker">A place to start</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d] sm:text-4xl">Popular care services.</h2></div>
                <Link href="/services" className="text-sm font-semibold text-blue-700 hover:text-blue-900">See all services</Link>
            </div>
            {loadError ? (
                <p className="text-center text-red-600 text-lg" role="alert">
                    Unable to load featured services right now. Please try again shortly.
                </p>
            ) : services.length === 0 ? (
                <p className="text-center text-gray-600 text-lg">
                    No featured services are available yet.
                </p>
            ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {services.map((service) => (
                        <ServiceCard key={service._id} service={service} />
                    ))}
                </div>
            )}
            </div>
        </section>
    );
};

export default Featured;
