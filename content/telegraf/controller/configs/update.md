---
title: Update a Telegraf configuration
seotitle: Update a Telegraf configuration with Telegraf Controller
description: >
  Use Telegraf Controller to update Telegraf TOML configuration files.
menu:
  telegraf_controller:
    name: Update a configuration
    parent: Manage configurations
weight: 102
---

Update a configuration to change plugin settings, parameters, and agent-level
options.

## Update a configuration

1.  In the {{% product-name %}} web interface, select **Configurations** in the 
    navigation bar.
2.  Click the name of the configuration you want to edit or click the
    **More button ({{% lucide "ellipsis-vertical" %}})** and select
    **{{% lucide "eye" %}} View/Edit**.
3.  Update global settings, [labels](/telegraf/controller/labels/assign/), parameters, and plugin settings as needed.
4.  Review the TOML preview and resolve any validation errors.
5.  Click **Save**.

**Save** appears when the configuration differs from the saved version,
whether you edit in the Code Editor or the Telegraf Builder.
If you leave the page with unsaved changes, the **Unsaved Changes** dialog
opens: **Stay** keeps you on the page, and **Leave** discards the edits.
Reloading or closing the browser tab also warns you.

When you save changes to a configuration's TOML content, {{% product-name %}}
records a new configuration version. Optionally describe your changes when
saving to make versions easier to identify in the version history. To view,
compare, roll back, or prune versions, see
[Manage configuration versions](/telegraf/controller/configs/versions/).

### Update configuration name and description

1.  In the {{% product-name %}} web interface, select **Configurations** in the 
    navigation bar.
2.  Click the name of the configuration you want to edit or click the
    **More button ({{% lucide "ellipsis-vertical" %}})** and select
    **{{% lucide "eye" %}} View/Edit**.
3.  Under **Configuration Information**, click the text under **Name** or
    **Description**. The name or description will load into a form field.
    The description field has **Write** and **Preview** tabs and supports
    Markdown.
    See [Format a description with Markdown](/telegraf/controller/configs/create/#format-a-description-with-markdown).
4.  Provide a new name or description and click **{{% lucide "check" %}}**.
    Names are unique among configurations and can be up to 255 characters.
    If another configuration already has the new name, the field stays open
    and shows `Configuration "<name>" already exists`.
    Descriptions can be up to 1,000 characters.

Name and description changes do not create a new configuration version.

## Auto-update agents

For agents to automatically recognize and load updates to their
configuration, include the `--config-url-watch-interval` with a duration value
that specifies how often the agent should check for updates—for example:

```bash
telegraf \
  --config https://locahost:8888/api/configs/xxxxxx/toml \
  --config-url-watch-interval 1h
```

In this example, the agent will check for configuration changes every hour and
automatically reload the configuration if the configuration has been updated.
