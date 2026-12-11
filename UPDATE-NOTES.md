# Portfolio update — 10 December 2026

## 1. A slightly shorter RB intro

The RB reveal takes 2.08 seconds and the closing fade takes 224 ms. The full audio sequence takes approximately 2.32 seconds including MP3 padding. The audio and animation share one timeline with pitch preservation. The silent fallback and the skip control also use the shorter timing.

When a browser blocks startup audio, “Play RB intro with sound” remains available after the silent intro ends. Selecting it replays the synchronized intro.

Internal links navigate immediately. Browsers supporting cross-document View Transitions display a 650 ms Cube Turn, with rotation direction following the section order. Other browsers use ordinary page navigation. Reduced-motion preferences skip the cube.

## 2. Image cards for every project

All **57 projects** and their **116 existing action links** have been retained, in their original order:

- AI/ML: 26
- Data Science: 15
- Web Development: 15
- Android: 1

Each card contains a project-themed cover, category, title, full description and its original Live Demo, Source Code, View Notebook, View Project, View Source or Download APK actions. Longer descriptions expand with Read more. The desktop layout has three columns, tablet layout two, and phone layout one. Search works together with the category filters and searches the title, description and topic.

The 57 local covers use topic-related photographs from Pexels. See PROJECT-COVER-NOTES.md for the sources.

Files involved:

- `projects.html`: project content and image paths.
- `project-gallery.css`: grid, cover, typography, filters and button styling.
- `project-gallery.js`: accessible description expansion.
- `script.js`: combined search/category filtering and empty-state count.

To change a project photograph later, place it in `images/project-photos/` and replace that card's image `src` and `alt` in `projects.html`. A wide 16:9 image fits the cover area. Keep the image's width and height attributes consistent with its aspect ratio.

## 3. Voice typing in the RB chatbot

Open the RB chat button at the bottom right. The composer now contains the message input, microphone and Send button.

1. Click the microphone and allow access if prompted.
2. Speak your question. Recognized words appear in the message box.
3. Click Stop, or pause until recognition finishes.
4. Review or edit the words, then press Enter or click Send.

**Speech never sends a message automatically.** Shift+Enter still inserts a newline. Typing corrections, closing the chat, resetting, submitting a message, switching away or starting the website's separate voice controls stops dictation. Late recognition events cannot overwrite your edits. The chatbot's project knowledge has also been aligned with all 57 listings in this upload.

Voice typing uses the browser's speech-recognition feature; it does not require an additional Groq API key. Availability and language support depend on the browser, and recognition may use the browser vendor's online speech service. The site enables voice typing only in a secure context with a supported speech API. On unsupported browsers, normal typing and sending remain available, with a clear message.

The original Groq server function and environment setup remain in place. The microphone only prepares text; the existing chat reply process handles the question after submission.

Files involved:

- `rb-assistant.js`: microphone lifecycle and editable transcription.
- `rb-dictation.css`: microphone button and composer styling.
- All root HTML pages: the additional shared microphone stylesheet.
- `script.js`: microphone handoff between chatbot dictation and page voice navigation.
- `portfolio-knowledge.json`: current project information.

## Open and use the folder

Extract the ZIP completely, then open the `Personal Portfolio` folder. All the original pages, artwork, audio and supporting files are included.

For local testing, serve this folder with your usual local development server, such as VS Code Live Server. This avoids the restrictions that affect fetch requests when HTML is opened directly from a file. Test dictation from the HTTPS version of your website or a supported localhost development setup.

The existing build command is still:

```sh
npm run build
```

It creates the publishable site in `dist` and includes the new images and styles. The Netlify configuration and server function are unchanged. The build continues to exclude environment files and server source from the public static output.

## Verification performed

- In this image correction, checked all 57 image paths, image file hashes and decoded image hashes are distinct, every cover is 960 × 540, all local references exist, and the site builds. All existing code, audio and page content outside the gallery image mapping and these notes is retained from the previous update.
- The interaction checks below were completed for the previous update; this revision changes cover images and their notes only.
- Confirmed all 57 project titles, full descriptions, categories, order and 116 link targets/labels match the uploaded source.
- Checked supported category URLs, combined filtering and search, no-results reset and description expansion with runtime tests.
- Checked speech result updates, no auto-send, manual corrections, Enter/Send, stop/reset/close, permission failure, unsupported contexts and late-event handling with mocked microphone and network events.
- Checked startup synchronization, full audio ending, silent fallback, skip, media errors and session/reduced-motion handling with simulated media clocks.
- Checked JavaScript syntax, local asset references and build output.

These are code and simulated interaction checks. A rendered browser preview was unavailable in the editing environment, and live microphone recognition and live Groq responses were not exercised. Test the microphone on your own device after opening the updated HTTPS site.

## Browser API references

- SpeechRecognition: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
- SpeechRecognition stop: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/stop
- SpeechRecognition abort: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/abort
- Audio pitch preservation: https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preservesPitch
