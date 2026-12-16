import { SITE_NAME } from "@/brand";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import { workspaceWidth } from "@/components/Workspace";
import Link from "next/link";
import PlayerIcon from "@/components/board/PlayerIcon";
import { useRouter } from "next/router";

interface Props {
  darkMode: boolean;
  switchDarkMode: () => void;
}

const pages = [
  { href: "/", name: "Analysis" },
  { href: "/online", name: "Online" },
  { href: "/editor", name: "Editor" },
  { href: "/sources/", name: "Sources" },
] as const;

export default function NavBar({ darkMode, switchDarkMode }: Props) {
  const { pathname } = useRouter();
  return (
    <Box
      component="header"
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        gap={{ xs: 0.75, sm: 2 }}
        sx={{
          maxWidth: workspaceWidth + 48,
          mx: "auto",
          px: { xs: 1.5, sm: 3 },
          py: 1,
          "@media (max-height: 540px)": { py: 0.25, gap: 0.5 },
        }}
      >
        <Typography
          component={Link}
          href="/"
          aria-label={SITE_NAME}
          sx={{
            display: "flex",
            alignItems: "center",
            fontSize: "1.42rem",
            fontWeight: 800,
            letterSpacing: "-.04em",
            color: "text.primary",
            textDecoration: "none",
            mr: "auto",
            whiteSpace: "nowrap",
          }}
        >
          <Box
            aria-hidden="true"
            sx={{ mr: 1, fontWeight: 400, letterSpacing: "normal" }}
          >
            <PlayerIcon side={darkMode ? "b" : "w"} />
          </Box>
          <Box
            component="span"
            sx={{
              "@media (max-height: 540px) and (max-width: 599px)": {
                display: "none",
              },
            }}
          >
            {SITE_NAME}
          </Box>
        </Typography>
        <Stack
          direction="row"
          component="nav"
          aria-label="Main navigation"
          gap={{ xs: 0, sm: 0.25 }}
          flexWrap="wrap"
          sx={{
            maxWidth: "100%",
            order: { xs: 3, sm: 0 },
            flexBasis: { xs: "100%", sm: "auto" },
            display: { xs: "grid", sm: "flex" },
            gridTemplateColumns: "repeat(4,minmax(0,1fr))",
            "@media (max-height: 540px) and (max-width: 599px)": {
              flex: 1,
              order: 0,
              minWidth: 0,
            },
          }}
        >
          {pages.map(({ href, name }) => (
            <Button
              key={href}
              component={href === "/sources/" ? "a" : Link}
              href={href}
              {...(href === "/sources/" && {
                "aria-label": "Sources and licences",
                title: "Sources and licences",
                target: "_blank",
                rel: "noopener noreferrer",
              })}
              aria-current={pathname === href ? "page" : undefined}
              color={pathname === href ? "primary" : "inherit"}
              sx={{
                color: pathname === href ? "text.primary" : "text.secondary",
                borderRadius: 2,
                bgcolor: pathname === href ? "action.selected" : undefined,
                fontSize: { xs: ".8rem", sm: ".84rem", md: ".9rem" },
                minWidth: 0,
                px: { xs: 0.5, sm: 0.75, md: 1.35 },
                "@media (max-height: 540px) and (max-width: 400px)": {
                  fontSize: ".7rem",
                  px: 0,
                },
                fontWeight: 650,
                textTransform: "none",
              }}
            >
              {name}
            </Button>
          ))}
        </Stack>
        <IconButton
          title={darkMode ? "Light theme" : "Dark theme"}
          aria-label={darkMode ? "Light theme" : "Dark theme"}
          onClick={switchDarkMode}
          size="small"
        >
          <span aria-hidden="true">{darkMode ? "☀" : "☾"}</span>
        </IconButton>
      </Stack>
    </Box>
  );
}
