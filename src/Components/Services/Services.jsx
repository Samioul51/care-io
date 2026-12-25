import { getServiceCategories, searchServices } from "@/actions/server/service";
import ServiceExplorer from "@/Components/Services/ServiceExplorer";

export default async function Services({ initialCategory = "" }) {
  try {
    const [initialResults, categories] = await Promise.all([
      searchServices({ page: 1, category: initialCategory }),
      getServiceCategories(),
    ]);
    return <ServiceExplorer initialResults={initialResults} categories={categories.sort()} initialCategory={initialCategory} />;
  } catch (error) {
    console.error("Failed to load services", error);
    return <ServiceExplorer initialResults={{ services: [], total: 0, page: 1, pages: 0 }} categories={[]} loadError />;
  }
}
