(() => {
  'use strict';
  const form = document.getElementById('portfolio-contact-form');
  if (!form) return;
  const status = document.getElementById('connect-form-status');
  const fallback = document.getElementById('connect-email-draft');
  const submit = form.querySelector('.connect-submit');
  const label = submit.querySelector('span');
  const email = 'bhowmikrohan83@gmail.com';
  function showStatus(message, state) {
    status.hidden = false;
    status.dataset.state = state;
    status.textContent = message;
  }
  function prepareDraft(data) {
    const subject = String(data.get('subject') || 'Portfolio inquiry');
    const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\n\n${data.get('message')}`;
    fallback.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    fallback.hidden = false;
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity() || submit.disabled) return;
    const data = new FormData(form);
    if (String(data.get('bot-field') || '').trim()) return;
    fallback.hidden = true;
    const preview = location.protocol === 'file:';
    if (preview) {
      showStatus('Form delivery is not active in this preview. Open the email draft to send your message.', 'notice');
      prepareDraft(data);
      return;
    }
    submit.disabled = true;
    label.textContent = 'Sending...';
    showStatus('Submitting your message...', 'pending');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams(data).toString(),
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Submission failed');
      form.reset();
      showStatus('Message submitted. Thank you for getting in touch!', 'success');
    } catch (error) {
      showStatus('Could not confirm submission. Your message is still here; retry or open an email draft.', 'error');
      prepareDraft(data);
    } finally {
      clearTimeout(timeout);
      submit.disabled = false;
      label.textContent = 'Send Message';
    }
  });
})();
