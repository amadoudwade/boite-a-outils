import Racine from "@/components/Racine";

export { viewport } from "@/data/pages";

export default function Cadre({ children }: { children: React.ReactNode }) { return <Racine langue="en">{children}</Racine>; }
