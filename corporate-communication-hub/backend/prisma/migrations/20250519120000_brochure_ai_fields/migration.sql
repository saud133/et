-- AlterTable: حقول اختيارية لدعم مولد البروشورات مع Ollama (non-breaking)
ALTER TABLE "BrochureDesign" ADD COLUMN IF NOT EXISTS "theme" TEXT;
ALTER TABLE "BrochureDesign" ADD COLUMN IF NOT EXISTS "generatedText" TEXT;
ALTER TABLE "BrochureDesign" ADD COLUMN IF NOT EXISTS "provider" TEXT;
