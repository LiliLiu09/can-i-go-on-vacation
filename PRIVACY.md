# Privacy Policy – Can I Go On Vacation?

_Last updated: December 18, 2026_

"Can I Go On Vacation?" (the "App") is an Atlassian Forge app built for Jira and Confluence Cloud.
This policy explains what data the App processes and where that data goes.

## Data the App processes

- **Jira data:** issue keys, summaries, descriptions and comments of resolved issues, plus the assignee's
  Atlassian account ID, display name and avatar. The App uses this data to replay past work in a simulation.
- **Confluence data:** the content of the handover page that you link to the App. The App also appends the
  sections you approve to that page.
- **Data you enter:** your answers to interview questions and the handover sections you approve.
- **Simulation results:** for each drill, the AI stand-in's steps, the judge's verdict and short excerpts of
  ticket text.

## Where data is stored

All data stays on Atlassian infrastructure:

- Simulation results, captured knowledge and settings are kept in **Forge Storage**, scoped to your site's
  installation.
- Handover content you approve is written to **your own Confluence page**.

The App makes **no requests to external services** (it has no egress permissions). AI features use
**Forge LLMs**, which Atlassian hosts. That processing is covered by
[Atlassian's privacy policy](https://www.atlassian.com/legal/privacy-policy).

## Sharing

The developer does not receive, sell or share your data. The developer cannot see your site's data.

## Retention and deletion

- **↺ Reset drills & lessons** in the App deletes the stored simulations and captured knowledge for that
  person, and restores the linked Confluence page to its earlier content.
- Uninstalling the App removes its Forge Storage data, as Atlassian's Forge data-retention policy describes.
- Demo data that the App creates (the `VACSIM` Jira project and Confluence space) is ordinary site content,
  and a site admin can delete it.

## Contact

For questions, use the support contact listed on the App's installation page.
