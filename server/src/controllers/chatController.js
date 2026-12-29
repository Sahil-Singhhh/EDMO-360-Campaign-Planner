import { parseCampaignPrompt } from '../services/chatPlannerService.js';

export function parseBriefFromChat(req, res) {
  const { message } = req.validatedBody;
  const result = parseCampaignPrompt(message);
  return res.status(200).json(result);
}
