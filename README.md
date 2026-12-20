# CHIEFSHOTS portrait studio

[Open the GitHub Pages demo](https://observationsai.github.io/chiefshots-demo/) · Built by Observation Labs with Next.js, TypeScript and React.

## Walkthrough

1. Start on Aster Technologies in Bengaluru. Use **QR check-in → Scan sample QR** to decode the displayed QR in the browser. In a fresh demo this checks in Tara Patel. A webcam, a saved pass image and manual entry are also supported.
2. Open the appointment, mark the portrait photographed and review the proofs. Select an edit, approve it and mark the portrait delivered. For a custom booking, upload sample JPEG, WebP or PNG files. Each portrait accepts up to eight files of up to 12 MB each. The browser saves resized previews.
3. Open a missed appointment, release it to standby and accept the two-minute offer. The held time is unavailable to other bookings until acceptance or expiry.
4. In **Photographer**, filter by station to see who is ready for the camera. Use **Retakes** to approve a reason and reserve an independent session.
5. Use the bell for email and WhatsApp previews. In **HR dashboard** review department progress, preview reminders and export a CSV. All locations combines shoot days in the selected project.
6. In **Projects**, switch between Aster Technologies and Nova Creative or add a client, shoot date and team. Each photographer gets one station with 15-minute appointments from 9 AM to 5 PM IST.
7. **Reset demo** removes your local changes and uploads and restores the sample data.

## Development

Use Node.js 24 and the pnpm version listed in package.json.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. Use the following checks for the static deployment.

```sh
pnpm check
pnpm test
NEXT_PUBLIC_BASE_PATH=/chiefshots-demo pnpm build
```

The GitHub Pages workflow checks and builds main, then publishes the out directory. The deployment uses GitHub Actions as its Pages source. When forking, change the base path for the new repository.

## Demo scope

All sample names, companies and generated headshots are illustrative. The sample shoot date for rescheduling rules is 21 December 2026. Offer timers use the current clock.

This is a single-browser demo. Use fictional data only. IndexedDB stores changes and photo previews on this device. Each browser starts with its own dataset. Use one tab for a walkthrough. Demo roles are switchable views and QR passes are booking references. There is no production authentication, shared database, third-party messaging or file delivery. Marking a portrait delivered updates its status. Camera access requires a supported browser and permission on HTTPS or localhost.

