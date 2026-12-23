import Dashboard from "@/app/page";

export const dynamic = "force-dynamic";

// A real route survives sign-in redirects which retain only the pathname.
export default function AccueilV4Page() {
  return <Dashboard searchParams={Promise.resolve({ vue: "v4" })} />;
}
