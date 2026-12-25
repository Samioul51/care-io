import Services from '@/Components/Services/Services';
import React from 'react';

export const dynamic = "force-dynamic";

const ServicesPage = async ({ searchParams }) => {
    const params = await searchParams;
    return <Services initialCategory={typeof params?.category === "string" ? params.category : ""} />;
};

export default ServicesPage;
