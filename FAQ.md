# Frequently Asked Questions

## General

### What is Guard AI?
An open-source platform for AI-proctored online exams. Teachers build exams, manage students and review flagged
moments with evidence; students take exams in the browser while computer-vision models on the server watch for phones,
other people, looking away, talking and impersonation.

### How can I contribute?
See [CONTRIBUTING.md](CONTRIBUTING.md).

## Setup and development

### How do I set up the development environment?
Fork and clone the repository, then follow [Development setup](README.md#development-setup) in the README: a FastAPI
backend in `backend/` and a Next.js frontend in `main-web-vecel/`.

### What should I do if I hit a runtime error?
Check the [Troubleshooting](CONTRIBUTING.md#troubleshooting) section of the contributing guide. If that doesn't help,
open an issue with the error message and the steps to reproduce it.

## Using Guard AI

### The app takes about a minute to respond the first time. Is something wrong?
No. On Render's free plan the API sleeps after 15 minutes without traffic and needs about a minute to wake, plus a few
seconds to load the AI models. Open the dashboard a few minutes before an exam; the *AI engine* card in the sidebar
shows *Online* when it is ready.

### A student can't start their exam after the identity check. Why?
When *Require Face ID* is on, questions unlock only once the student's face matches the reference photo their teacher
uploaded. Students without a registered photo wait for the teacher, who can approve them from the live view or turn
the setting off for open exams.

### "Watch live" says it couldn't connect.
Live video goes directly between the two browsers. Some strict networks (campus or office Wi-Fi, some mobile
carriers) block direct connections; adding a free TURN relay fixes this (see the deployment guide in the README).

### Is the webcam video recorded?
No. Frames are analysed in memory and only flagged moments are kept as evidence snapshots. Live video goes browser to
browser and is not stored.

## Participation

### How can I give feedback?
Through the [feedback form](https://docs.google.com/forms/d/e/1FAIpQLSdqqOSG82asLvwYaL6YfR35y2m6t_x_j7SHeS3W4636mzM-oQ/viewform?usp=dialog).

### How can I join the community?
Join the [Discord server](https://discord.gg/pBasetQn) or follow [@Hitesh_0003](https://x.com/Hitesh_0003). For
anything else, email the maintainers at [hiteshofficial0001@gmail.com](mailto:hiteshofficial0001@gmail.com).
