import { getFeaturedServices } from "@/actions/server/service";
import ServiceCard from "@/Components/ServiceCard/ServiceCard";
import TextType from "@/Components/TextType";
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
        <div className="w-full max-w-[1440px] mb-[100px] mx-auto">
            <div className="text-black text-3xl lg:text-[40px] font-bold text-center mb-10">
                <TextType
                    as="h2"
                    text={"Featured Services"}
                    typingSpeed={100}
                    pauseDuration={1500}
                    showCursor={false}
                    startOnVisible={true}
                    deletingSpeed={0}
                    loop={false}
                />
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
                <div className="w-full max-w-full gap-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                    {services.map((service) => (
                        <ServiceCard key={service._id} service={service} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default Featured;
