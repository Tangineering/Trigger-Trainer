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

## 4. Release

Do not release less than 24 hours before a class, except to return to an earlier release.

1. On `main`, run `npm run stamp -- 1.2.0` with the new number. This command also adds the section to `CHANGELOG.md`.
2. Read the new section of `CHANGELOG.md` and correct it.
3. Run `npm test`.
4. Commit and push `main`.
5. Do the phone check of `docs/PHONE_CHECK.md` with this commit, on an iPhone and on an Android phone.
6. On GitHub, open **Actions → release → Run workflow**. Select `main`, enter the number and confirm the phone check.
7. When the workflow is green, open the public page on a phone. **About** on the start screen shows the new number.

From a terminal, step 6 is `gh workflow run release.yml --ref main -f number=1.2.0 -f phone_check=true`.

If you serve a test copy to a phone for step 5, use a new number for each changed copy, or remove the website data of that
address first. The worker treats two files with the same number as the same file.

A phone with a connection shows the new release at the first load. On a slow connection it opens the old release, installs
the new one meanwhile, and shows it at the second load. A phone that opened the page less than 10 minutes before the release
can still have the old page in the browser cache, if it runs release 0.18.1 or older.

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
newer release.

## 6. If the page does not change

The last step of the workflow fails when the public page is not the new release after 15 minutes. `release` and the tag are
then already set.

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
