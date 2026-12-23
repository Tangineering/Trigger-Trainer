# Release

This document describes how a new version of the page reaches the phones, and how to return to an earlier one. Only the
owner releases.

## 1. How it works

`main` is the development branch. GitHub Pages serves the branch `release` (D-131). The workflow **release**
(`.github/workflows/release.yml`) changes the public page in this order:

1. It checks the request: the phone check is confirmed, the number is new, and the files agree.
2. It runs all tests of `.github/workflows/test.yml` on the same commit.
3. It moves `release` forward to that commit and sets the tag `v<number>`. If one of the two fails, neither changes.
4. It starts the Pages build and waits until the public page has the new `sw.js`.

If a test fails, the public page does not change.

## 2. The release number

The page has one release number, for example 1.2.0. It appears on About, in Settings → **Advanced** → **Sensors** and in each recording. It
is separate from the engine `VERSION`, which changes only when the engine gives other results for the same input.

| Part | Increase it when |
|---|---|
| First | Students must be told about the change: a new rule, a new look of the trainer |
| Second | The release adds or changes a function |
| Third | The release only corrects something, or returns to an earlier release |

When you increase a part, set the parts after it to 0. A number is easier to call out in a class than a date, and two
releases on one day need no suffix. Tags up to `v0.18.1` carry the engine version. The first release with its own number is
1.0.0.

## 3. Files of the site

Run `npm run stamp` after each change to a served file, and commit the result. The command reads the links in `index.html`.
It then writes the release number into each link and the list of files with their checksums into `sw.js`. To add a file,
link it and run the command. The files of `instructor.html` and `card.html` get the number too, but they are not in the list of `sw.js` (D-185, D-186). If two branches changed the list, merge the other files, then run the command again.

The empty file `.nojekyll` tells Pages to serve the files as they are. Without it, Pages converts each document, and a document with a
template sign such as two braces can stop the build after the tag is set.

## 4. Release

Do not release less than 24 hours before a class, except to return to an earlier release.

1. On `main`, run `npm run stamp -- 1.2.0` with the new number. This command also adds the section to `CHANGELOG.md`.
2. Read the new section of `CHANGELOG.md` and correct it.
3. Run `npm test`.
4. Commit and push `main`.
5. Do the section "Release check" of `docs/PHONE_CHECK.md` with this commit, on an iPhone and on an Android phone. It takes about 15 minutes
   for each phone. "Test address" below describes how to open the commit on a phone before the release. The section "Full check" is not
   necessary for a release.
6. On GitHub, open **Actions → release → Run workflow**. Select `main`, enter the number and confirm the phone check.
7. When the workflow is green, open the public page on a phone. **About** on the start screen shows the new number.

Do not push to `main` until the workflow has ended. If GitHub refuses the push because of a workflow file, start the workflow again from
the newest commit of `main`.

From a terminal, step 6 is `gh workflow run release.yml --ref main -f number=1.2.0 -f phone_check=true`.

A phone with a connection shows the new release at the first load. On a slow connection it opens the old release, installs
the new one meanwhile, and shows it at the second load. A phone that opened the page less than 10 minutes before the release
can still have the old page in the browser cache, if it runs release 0.18.1 or older.

### Test address

Pages serves only the branch `release`, and an iPhone gives motion data only to a page over HTTPS. The phone check before a release
therefore needs another HTTPS address. The second repository is the proposed way; the owner has not chosen yet. There are two ways:

- **Tunnel.** A tunnel program gives a local static server an HTTPS address. This address has its own storage on the phone. However, the
  computer must stay on, the data passes a third party, and the address can change at each start. It suits a short look.
  For steps 1 and 2 of the phone check, the server must give the old release first.
- **Second repository.** A public repository with Pages has a fixed address and can also rehearse the release workflow. It suits the whole
  section "Release check".

The second repository needs these steps one time:

1. Do steps 1 to 4 at the start of this section.
2. Create the repository: `gh repo create Tangineering/Trigger-Trainer-test --public`.
3. Get the tags: `git fetch origin --tags`.
4. Push `main` first: `git push https://github.com/Tangineering/Trigger-Trainer-test.git main:refs/heads/main`.
5. Push the last release: `git push https://github.com/Tangineering/Trigger-Trainer-test.git "v0.18.1^{commit}:refs/heads/release" v0.18.1`.
6. In the test repository, open **Settings → Pages**. Select **Deploy from a branch**, `release` and `/ (root)`, then save. Wait until
   `https://tangineering.github.io/Trigger-Trainer-test/` shows the old release.
7. Do step 1 of the phone check on both phones.
8. Rehearse the workflow in the test repository: `gh workflow run release.yml -R Tangineering/Trigger-Trainer-test --ref main -f number=1.0.0
   -f phone_check=true`. The confirmation of the phone check is correct only for this rehearsal.
9. When the workflow is green, go on with step 2 of the phone check. The change from the old release at this address is the same as the later
   change at the public address. If the old page shows two times, wait 10 minutes and open it again.

After each correction, push `main` to both branches of the test repository:
`git push https://github.com/Tangineering/Trigger-Trainer-test.git main:refs/heads/main main:refs/heads/release`.

- **Same number.** The worker treats two files with the same number as the same file. The first load after a correction can therefore mix new
  and old files. Open the page, wait 10 seconds, close it and open it again. A new number for each changed copy is the safer way.
- **Same origin.** The test address and the public page share the storage of the phone. Settings that change at one address change at the
  other. The worker of a test copy can delete the offline copy of the public page; that copy returns when the public page opens with a
  connection. Before the phone check, write down your own settings, and set them again after it. A tunnel, or a repository of
  another account, avoids this.
- **Student card.** The card and the QR code carry the address at which they are open. Do not print them from the test address.

When the check is complete, delete the test repository, or switch off its Pages. Remove its icon from the home screen of the phone.

## 5. Return to an earlier release

A return is a new release with the files of the old one. It has a higher number, so every phone gets it in the normal way.
In this example 1.2.0 is faulty and 1.1.0 was good.

1. Make a branch from the public release: `git fetch origin --tags`, then `git switch -c return-1.2.1 origin/release`.
2. Take all files of the good release: `git restore --source v1.1.0 --staged --worktree .`
3. Give them the new number: `npm run stamp -- 1.2.1`.
4. Commit: `git add -A`, then `git commit -m "Return to release 1.1.0 as 1.2.1"`.
5. Push the branch: `git push -u origin return-1.2.1`.
6. Start the workflow **release** from the branch `return-1.2.1` with the number 1.2.1. The phone check of 1.1.0 counts.
7. Record the return in `main` without its files: `git switch main`, then `git merge -s ours return-1.2.1`.
8. Correct the fault on `main`. Give the next release a number above 1.2.1.

### Return to 0.18.1

Release 0.18.1 has no release workflow. To return to it, the owner runs this command:

```
git push --force-with-lease origin "v0.18.1^{commit}:refs/heads/release"
```

A rule that protects `release` from a force push must be off for this command. Pages builds the branch, because this push
does not come from a workflow. `tests/browser/release.test.js` checks that a phone gets 0.18.1 back and later moves to a
newer release. On a slow connection a phone can show "The page did not load completely" one time. **Reload** corrects it.

## 6. If the page does not change

These steps apply when any step of the workflow after the tag fails. `release` and the tag are then already set. The last step fails
when the public page is not the new release after 15 minutes. A refused request for the Pages build gives only a warning, and the last
step goes on waiting.

1. Look at the newest build under **Actions → pages-build-deployment**. If it failed, run it again.
2. If there is no new build, run `gh api --method POST repos/Tangineering/Trigger-Trainer/pages/builds` as the owner.

Do not run the workflow again with the same number; it stops because the tag exists.

## 7. Sources

- "Commits pushed by a GitHub Actions workflow that uses the `GITHUB_TOKEN` do not trigger a GitHub Pages build."
  GitHub Docs, [Configuring a publishing source for your GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
  For this reason the workflow requests the build.
- The request `POST /repos/{owner}/{repo}/pages/builds` accepts the token of a workflow with the permission `pages: write`.
  GitHub Docs, [Permissions required for GitHub Apps](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps).

The first run of the workflow must confirm the second point for this repository.
