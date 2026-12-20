import { renderToBuffer } from "@react-pdf/renderer";
import ResumePdf from "@/components/ResumePdf";
import { getContent } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const content = await getContent();
  const pdf = await renderToBuffer(<ResumePdf content={content} />);
  const name = content.settings.name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "My";
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}_Resume.pdf"`, "Cache-Control": "no-store" },
  });
}
