# Diagrams

Each diagram has a Mermaid source (`.mmd`) and a pre-rendered `.png` that the main README and the SRS embed.
Images are used because GitHub renders many live Mermaid blocks on one page unreliably (random "unable to render rich display").

Regenerate after editing a source:

```bash
npx -p @mermaid-js/mermaid-cli mmdc -i docs/diagrams/NAME.mmd -o docs/diagrams/NAME.png -b white -s 2
```
