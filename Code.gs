const APP_NAME = 'PDF2Sheet';
const APP_TAGLINE = 'PDF tables, straight into your Excel';

function onGmailMessageOpen(e) {
  const meta = getMessageContext_(e);
  if (!meta.ok) {
    return [buildErrorCard_(meta.message)];
  }

  const pdfs = listPdfAttachments_(meta.message);
  if (pdfs.length === 0) {
    return [buildInfoCard_('このメールにはPDF添付がありません。')];
  }

  const section = CardService.newCardSection()
    .setHeader('検出したPDF添付');

  pdfs.forEach((pdf) => {
    section.addWidget(
      CardService.newDecoratedText()
        .setTopLabel('PDF')
        .setText(pdf.name)
        .setBottomLabel(formatBytes_(pdf.size))
    );
  });

  const queueAction = CardService.newAction()
    .setFunctionName('queuePdfAttachments')
    .setParameters({ messageId: meta.messageId });

  section.addWidget(
    CardService.newTextButton()
      .setText('Queueへ送信')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setOnClickAction(queueAction)
  );

  const card = CardService.newCardBuilder()
    .setHeader(
      CardService.newCardHeader()
        .setTitle(APP_NAME)
        .setSubtitle(APP_TAGLINE)
    )
    .addSection(section)
    .build();

  return [card];
}

function queuePdfAttachments(e) {
  const meta = getMessageContext_(e);
  if (!meta.ok) {
    return cardActionResponse_('message context が取得できませんでした。');
  }

  const config = getConfig_();
  if (!config.ok) {
    return cardActionResponse_(config.message);
  }

  const message = GmailApp.getMessageById(meta.messageId);
  const attachments = listPdfAttachments_(message);
  if (attachments.length === 0) {
    return cardActionResponse_('PDF添付が見つかりませんでした。');
  }

  let queued = 0;
  attachments.forEach((pdf) => {
    const payload = {
      user_email: meta.userEmail,
      filename: pdf.name,
      pdf_base64: Utilities.base64Encode(pdf.bytes)
    };

    const response = UrlFetchApp.fetch(config.endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'X-Gmail-Addon-Secret': config.secret
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const status = response.getResponseCode();
    if (status >= 200 && status < 300) {
      queued += 1;
    }
  });

  return cardActionResponse_(`${queued}/${attachments.length} 件をQueueに送信しました。`);
}

function getMessageContext_(e) {
  if (!e || !e.gmail || !e.gmail.messageId || !e.gmail.accessToken) {
    return { ok: false, message: 'Gmail context が不足しています。' };
  }

  GmailApp.setCurrentMessageAccessToken(e.gmail.accessToken);
  const messageId = e.gmail.messageId;
  const message = GmailApp.getMessageById(messageId);
  const userEmail = Session.getActiveUser().getEmail() || getFallbackUserEmail_();

  if (!userEmail) {
    return {
      ok: false,
      message: 'ユーザーEmailが取得できません。Workspace環境で実行してください。'
    };
  }

  return { ok: true, messageId, message, userEmail };
}

function listPdfAttachments_(message) {
  return message.getAttachments({ includeInlineImages: false, includeAttachments: true })
    .filter((att) => isPdf_(att))
    .map((att) => {
      const bytes = att.getBytes();
      return {
        name: att.getName() || 'attachment.pdf',
        size: bytes.length,
        bytes
      };
    });
}

function isPdf_(attachment) {
  const contentType = (attachment.getContentType() || '').toLowerCase();
  const filename = (attachment.getName() || '').toLowerCase();
  return contentType === 'application/pdf' || filename.endsWith('.pdf');
}

function getConfig_() {
  const props = PropertiesService.getScriptProperties();
  const endpoint = props.getProperty('PDF2SHEET_QUEUE_ENDPOINT');
  const secret = props.getProperty('PDF2SHEET_ADDON_SECRET');

  if (!endpoint || !secret) {
    return {
      ok: false,
      message: 'Script Properties に PDF2SHEET_QUEUE_ENDPOINT / PDF2SHEET_ADDON_SECRET を設定してください。'
    };
  }

  return { ok: true, endpoint, secret };
}

function getFallbackUserEmail_() {
  return PropertiesService.getScriptProperties().getProperty('PDF2SHEET_USER_EMAIL') || '';
}

function buildInfoCard_(text) {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle(APP_NAME).setSubtitle(APP_TAGLINE))
    .addSection(
      CardService.newCardSection()
        .addWidget(CardService.newTextParagraph().setText(text))
    )
    .build();
}

function buildErrorCard_(text) {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle(APP_NAME).setSubtitle('Error'))
    .addSection(
      CardService.newCardSection()
        .addWidget(CardService.newTextParagraph().setText(text))
    )
    .build();
}

function cardActionResponse_(text) {
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText(text))
    .build();
}

function formatBytes_(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
