import { Router } from 'express';
import { generateAiNarrativeInsights, generateRetailAiReply } from '../services/aiService.js';

const router = Router();

router.post('/chat', async (req, res) => {
  try {
    const { question, datasetContext, history } = req.body || {};
    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: 'Question is required.' });
    }
    const reply = await generateRetailAiReply({
      question: String(question).trim(),
      datasetContext: datasetContext || {},
      history: Array.isArray(history) ? history : [],
    });
    return res.json(reply);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI processing failed.' });
  }
});

router.post('/insights', async (req, res) => {
  try {
    const { datasetContext } = req.body || {};
    const result = await generateAiNarrativeInsights(datasetContext || {});
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI insight generation failed.' });
  }
});

export default router;
