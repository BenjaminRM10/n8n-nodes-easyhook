# Easyhook customer API coverage

Compared API `b2bdb90` and the MCP public inventory with n8n `025abe2` (0.2.45).
There are 98 direct method/path pairs, four aliases and two portal-only actions.
Admin, provider callbacks, internal routes and unreleased channels are outside the public catalog.

The table uses stable workflow keys. **Existing** includes operations kept compatible with saved workflows.
**New** means directly callable from a workflow. In 0.2.45, account and sender reads were credential
checks or selectors. Webhook setup and cleanup belonged to the trigger. That trigger still manages its own subscription.
`hosted` and `visitor` use Easyhook Session. All other available actions use Easyhook.
The tests execute every direct row and each listed variant against simulated HTTP helpers.

The Message, Email and WhatsApp labels replace Message Action, Email Only and WhatsApp Only.
Scheduled Message now distinguishes checking status from cancellation. Retry Failed Deliveries
requeues failures, while Replay History starts a separate WhatsApp import. WhatsApp sends
a Flow, WhatsApp Flow manages definitions and responses, and WhatsApp Consent manages the account policy.

| Method and path | Resource and operation | Coverage |
| --- | --- | --- |
| `GET /v1/me` | `account.getAccount` | New |
| `GET /v1/senders` | `account.listSenders` | New |
| `GET /v1/senders/:accountId/health` | `account.senderHealth` | New |
| `PUT /v1/contacts` | `account.upsertContact` | New |
| `GET /v1/conversations` | `conversation.listConversations` | New |
| `GET /v1/conversations/:contact/messages` | `conversation.getMessages` | New |
| `GET /v1/conversations/:contact/messages/wait` | `conversation.waitForMessage` | New |
| `POST /v1/messages/text` | `message.sendText` | Existing |
| `POST /v1/messages/humanized-text` | `message.sendText` | Existing |
| `POST /v1/messages/media` | `message.sendMedia` | Existing |
| `POST /v1/messages/interactive` | `message.sendInteractive` | Existing |
| `POST /v1/messages/quick-replies` | `message.sendQuickReplies` | Existing |
| `POST /v1/messages/read` | `messageControl.sendRead` | Existing |
| `POST /v1/messages/typing` | `messageControl.sendTyping` | Existing |
| `POST /v1/messages/reaction` | `messageControl.sendReaction` | Existing |
| `POST /v1/messages/reply` | `messageControl.sendReply` | Existing |
| `DELETE /v1/scheduled-messages/:scheduledMessageId` | `scheduledMessage.cancel` | Existing |
| `GET /v1/scheduled-messages/:scheduledMessageId` | `scheduledMessage.getScheduled` | New |
| `GET /v1/media/:mediaAssetId/download` | `media.download` | Existing |
| `GET /v1/media` | `media.list` | Existing |
| `POST /v1/media` | `media.upload` | Existing |
| `DELETE /v1/media/:mediaAssetId` | `media.delete` | Existing |
| `POST /v1/messages/channel/media/upload` | `media.sendChannelFile` | New |
| `GET /v1/templates` | `template.list` | Existing |
| `POST /v1/templates/sync` | `template.sync` | Existing |
| `POST /v1/templates/classify` | `template.classify` | Existing |
| `POST /v1/templates` | `template.create` | Existing |
| `POST /v1/templates/media` | `template.uploadHeader` | New |
| `POST /v1/templates/delete` | `template.deleteTemplate` | New |
| `POST /v1/messages/flow` | `whatsapp.sendFlow` | Existing |
| `POST /v1/messages/template` | `whatsapp.sendTemplate` | Existing |
| `GET /v1/consent/status` | `whatsapp.getConsentStatus` | Existing |
| `POST /v1/consent` | `whatsapp.sendConsent`, `whatsapp.recordConsent`, `voiceCall.recordVoiceConsent` | Existing |
| `GET /v1/consent/config` | `consent.getConsentConfig` | New |
| `PATCH /v1/consent/config` | `consent.updateConsent` | New |
| `POST /v1/consent/enable` | `consent.enableConsent` | New |
| `GET /v1/flows` | `flow.listFlows` | New |
| `POST /v1/flows` | `flow.createFlow` | New |
| `POST /v1/flows/sync` | `flow.syncFlows` | New |
| `POST /v1/flows/:flowId/publish` | `flow.publishFlow` | New |
| `DELETE /v1/flows/:flowId` | `flow.deleteFlow` | New |
| `GET /v1/flows/:flowId/submissions` | `flow.getSubmissions` | New |
| `POST /v1/onboarding/sessions` | `onboarding.createOnboarding` | Existing |
| `POST /v1/onboarding/sessions/send` | `onboarding.sendOnboarding` | Existing |
| `POST /v1/messages/email` | `email.sendEmail`, `email.replyEmail` | Existing |
| `POST /v1/messages/email/forward` | `email.forwardEmail` | Existing |
| `POST /v1/email/actions` | `email.updateEmail` | Existing |
| `POST /v1/email/drafts` | `email.createEmailDraft` | Existing |
| `PUT /v1/email/drafts/:draftId` | `email.updateEmailDraft` | Existing |
| `POST /v1/email/drafts/:draftId/send` | `email.sendEmailDraft` | Existing |
| `GET /v1/webhooks` | `webhook.listWebhooks` | New |
| `GET /v1/webhooks/options` | `webhook.getOptions` | New |
| `GET /v1/webhooks/:hookId` | `webhook.getWebhook` | New |
| `POST /v1/webhooks` | `webhook.createWebhook` | New |
| `DELETE /v1/webhooks/:hookId` | `webhook.deleteWebhook` | New |
| `PATCH /v1/webhooks/:hookId` | `webhook.updateEvents` | New |
| `POST /v1/webhooks/:hookId/pause` | `webhook.pauseWebhook` | New |
| `POST /v1/webhooks/:hookId/resume` | `webhook.resumeWebhook` | New |
| `POST /v1/webhooks/:hookId/replay` | `webhook.retryDeliveries` | New |
| `POST /v1/webhooks/:hookId/history-replays` | `webhook.startReplay` | New |
| `GET /v1/webhooks/:hookId/history-replays/:replayId` | `webhook.getReplay` | New |
| `GET /v1/telecom/capabilities` | `telecom.getCapabilities` | New |
| `GET /v1/telecom/numbers` | `telecom.listNumbers` | New |
| `GET /v1/telecom/numbers/available` | `telecom.searchNumbers` | New |
| `GET /v1/call-routing` | `callRouting.getRouting`, `callRouting.getDefaultRouting` | New |
| `PATCH /v1/call-routing` | `callRouting.updateRouting`, `callRouting.updateDefaultRouting` | New |
| `GET /v1/whatsapp/calling/settings` | `whatsappCalling.getSettings` | New |
| `PATCH /v1/whatsapp/calling/settings` | `whatsappCalling.updateSettings` | New |
| `GET /v1/whatsapp/calling/permissions` | `whatsappCalling.getPermission` | New |
| `POST /v1/whatsapp/calling/permissions` | `whatsappCalling.requestPermission` | New |
| `POST /v1/call-endpoints` | `voiceCall.registerEndpoint` | New |
| `POST /v1/call-endpoints/:endpointId/token` | `voiceCall.issueToken` | New |
| `POST /v1/calls` | `voiceCall.startHumanCall`, `voiceCall.startAiCall` | New human call, existing AI call |
| `GET /v1/calls/:callId` | `voiceCall.getCall` | Existing |
| `GET /v1/calls/:callId/signaling` | `voiceCall.getSignaling` | New |
| `POST /v1/calls/:callId/actions/claim` | `voiceCall.controlCall` | New |
| `POST /v1/calls/:callId/actions/pre-accept` | `voiceCall.controlCall` | New |
| `POST /v1/calls/:callId/actions/accept` | `voiceCall.controlCall` | New |
| `POST /v1/calls/:callId/actions/decline` | `voiceCall.controlCall` | New |
| `POST /v1/calls/:callId/actions/hangup` | `voiceCall.hangupCall` | Existing |
| `POST /v1/live-chat/identity-tokens` | `liveChat.createIdentity` | New |
| `POST /v1/live-chat/app/conversations` | `liveChat.createConversation` | New |
| `GET /v1/onboarding/sessions/:token` | `hosted.getSession` | New |
| `POST /v1/onboarding/sessions/:token/oauth/start` | `hosted.startOAuth` | New |
| `POST /v1/onboarding/sessions/:token/complete` | `hosted.completeSignup` | New |
| `POST /v1/onboarding/sessions/:token/connect` | `hosted.connectMeta`, `hosted.selectPage`, `hosted.connectTelegram`, `hosted.connectMailbox` | New |
| `POST /v1/live-chat/sessions` | `visitor.startSession` | New |
| `POST /v1/live-chat/sessions/refresh` | `visitor.refreshSession` | New |
| `GET /v1/live-chat/sessions/current/conversations` | `visitor.listChats` | New |
| `GET /v1/live-chat/sessions/current/media/:mediaAssetId` | `visitor.downloadChat` | New |
| `GET /v1/live-chat/sessions/current/messages` | `visitor.readChat` | New |
| `GET /v1/live-chat/sessions/current/conversations/:conversationId/messages` | `visitor.readChat` | New |
| `GET /v1/live-chat/sessions/current/state` | `visitor.chatState` | New |
| `GET /v1/live-chat/sessions/current/conversations/:conversationId/state` | `visitor.chatState` | New |
| `POST /v1/live-chat/sessions/current/messages` | `visitor.sendChat` | New |
| `POST /v1/live-chat/sessions/current/conversations/:conversationId/messages` | `visitor.sendChat` | New |
| `POST /v1/live-chat/sessions/current/actions` | `visitor.actOnChat` | New |
| `POST /v1/live-chat/sessions/current/conversations/:conversationId/actions` | `visitor.actOnChat` | New |
| `POST /v1/messages/send` | `message.sendText` | Canonical alias |
| `POST /v1/messages/sms` | `message.sendText` | Canonical alias |
| `POST /v1/messages/channel/text` | `message.sendText` | Canonical alias |
| `POST /v1/messages/channel/media` | `message.sendMedia` | Canonical alias |
| `POST /v1/telecom/numbers/orders` | — | Excluded · recurring purchase |
| `DELETE /v1/senders/:accountId` | — | Excluded · sender disconnection |
