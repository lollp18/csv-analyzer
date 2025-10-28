import { NextRequest, NextResponse } from "next/server";
import { googleAI } from '@genkit-ai/google-genai';
import { genkit, z } from 'genkit';



export default async function POST (req: NextRequest){
    try {
    const form = await req.formData();



    const ai = genkit({
        plugins: [googleAI()],
      });
      
      const menuSuggestionFlow = ai.defineFlow(
        {
          name: 'menuSuggestionFlow',
          inputSchema: z.object({ theme: z.string() }),
          outputSchema: z.object({ menuItem: z.string() }),
          streamSchema: z.string(),
        },
        async ({ theme }, { sendChunk }) => {
          const { stream, response } = ai.generateStream({
            model: googleAI.model('gemini-2.5-flash'),
            prompt: `Invent a menu item for a ${theme} themed restaurant.`,
          });
      
          for await (const chunk of stream) {
            sendChunk(chunk.text);
          }
      
          const { text } = await response;
          return { menuItem: text };
        }
      );


      return NextResponse.json(menuSuggestionFlow);


} catch(err){

    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("API Error:", err);
    return NextResponse.json({ error: errorMessage }, { status: 500 });


}




}