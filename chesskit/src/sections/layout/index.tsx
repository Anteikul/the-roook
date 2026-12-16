import { Box, CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { PropsWithChildren, useMemo } from "react";
import { workspaceWidth } from "@/components/Workspace";
import NavBar from "./NavBar";
import { red } from "@mui/material/colors";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { MAIN_THEME_COLOR } from "@/constants";

export default function Layout({ children }: PropsWithChildren) {
  const [isDarkMode, setDarkMode] = useLocalStorage("useDarkMode", true);

  const theme = useMemo(
    () =>
      createTheme({
        typography: {
          fontFamily: "Roboto, system-ui, sans-serif",
          button: {
            textTransform: "none",
            fontWeight: 700,
            letterSpacing: "0",
          },
          h6: { fontWeight: 700, fontSize: "1.08rem", letterSpacing: "-.02em" },
          body2: { lineHeight: 1.55 },
        },
        components: {
          MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
              root: { borderRadius: 9, minHeight: 38 },
              sizeSmall: { minHeight: 32 },
              contained: { fontWeight: 700 },
              outlined: { borderColor: isDarkMode ? "#484848" : "#bfbfbf" },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: {
                fontWeight: 600,
                borderRadius: 8,
                fontVariantNumeric: "tabular-nums",
              },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              root: {
                borderRadius: 9,
                backgroundColor: isDarkMode ? "#161616" : "#fafafa",
              },
            },
          },
          MuiDialog: {
            styleOverrides: {
              container: { alignItems: "center", justifyContent: "center" },
              paper: {
                backgroundImage: "none",
                borderRadius: 16,
                margin: 16,
                maxHeight: "calc(100% - 32px)",
                "&.MuiDialog-paperFullWidth": { width: "calc(100% - 32px)" },
              },
            },
          },
          MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
          MuiCssBaseline: {
            styleOverrides: {
              "#__next": {
                height: "100dvh",
                display: "grid",
                gridTemplateRows: "auto minmax(0, 1fr)",
                gridTemplateColumns: "minmax(0, 1fr)",
              },
              summary: { cursor: "pointer" },
            },
          },
        },
        palette: {
          mode: isDarkMode ? "dark" : "light",
          background: {
            default: isDarkMode ? "#101010" : "#f8f8f8",
            paper: isDarkMode ? "#1b1b1b" : "#ffffff",
          },
          text: {
            primary: isDarkMode ? "#f5f5f5" : "#151515",
            secondary: isDarkMode ? "#b5b5b5" : "#565656",
          },
          divider: isDarkMode ? "#343434" : "#dadada",
          action: {
            selected: isDarkMode ? "#343434" : "#e2e2e2",
            hover: isDarkMode ? "#202020" : "#eeeeee",
          },
          error: {
            main: red[400],
          },
          primary: {
            main: isDarkMode ? MAIN_THEME_COLOR : "#161616",
          },
          secondary: {
            main: isDarkMode ? "#1b1b1b" : "#ffffff",
          },
        },
      }),
    [isDarkMode]
  );

  if (isDarkMode === null) return null;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <NavBar
        darkMode={isDarkMode}
        switchDarkMode={() => setDarkMode((val) => !val)}
      />
      <Box
        component="main"
        sx={{
          width: "100%",
          maxWidth: workspaceWidth + 48,
          minHeight: 0,
          containerType: "size",
          overflow: "auto",
          "&:has([data-board-workspace])": { overflow: "clip" },
          mx: "auto",
          px: { xs: 1.25, sm: 3 },
          pt: { xs: 1, sm: 2 },
          "@media (max-height: 540px)": { pt: 0.5 },
        }}
      >
        {children}
      </Box>
    </ThemeProvider>
  );
}
