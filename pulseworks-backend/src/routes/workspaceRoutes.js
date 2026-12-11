import { Router } from 'express'
import { listActivity, listChatMessages } from '../controllers/workspaceController.js'
import { requireAuth } from '../middleware/authenticate.js'

const router = Router()

router.use(requireAuth)
router.get('/activity', listActivity)
router.get('/chat/messages', listChatMessages)

export default router
