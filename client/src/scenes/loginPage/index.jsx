import PropTypes from "prop-types";
import { Box, Typography, useTheme, useMediaQuery } from "@mui/material";
import Form from "./Form";

// Illustrative lots for the hero — the same outcomes the demo data produces.
const SAMPLE_LOTS = [
  { name: "Fresh Milk 1L", code: "MLK-0417", sold: 67, leftOver: "100 left over", action: "25% off", tone: "#ffa543" },
  { name: "Whole Wheat Bread", code: "BRD-1103", sold: 86, leftOver: "10 left over", action: "Donate today", tone: "#ec4343" },
  { name: "Paracetamol 500mg", code: "PCM-25C", sold: 100, leftOver: "sells through", action: "Safe", tone: "#04bf0c" },
];

function LotCard({ name, code, sold, leftOver, action, tone }) {
  return (
    <Box className="ww-glass ww-float" sx={{ p: 1.75, width: "100%", maxWidth: 360 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
        <Box minWidth={0}>
          <Typography fontWeight={700} fontSize={14} noWrap>
            {name}
          </Typography>
          <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.65)" }}>
            {code} · {leftOver}
          </Typography>
        </Box>
        <Box
          sx={{
            px: 1.25,
            py: 0.4,
            borderRadius: "999px",
            fontSize: 12,
            fontWeight: 700,
            backgroundColor: tone,
            color: "#0f1e44",
            whiteSpace: "nowrap",
          }}
        >
          {action}
        </Box>
      </Box>
      <Box sx={{ height: 8, borderRadius: "999px", overflow: "hidden", display: "flex", bgcolor: "rgba(255,255,255,0.14)" }}>
        <Box className="ww-grow" width={`${sold}%`} sx={{ background: "linear-gradient(90deg, #38d1f1, #b7f5c0)" }} />
        {sold < 100 && <Box className="ww-stripes" flex={1} />}
      </Box>
    </Box>
  );
}

LotCard.propTypes = {
  name: PropTypes.string.isRequired,
  code: PropTypes.string.isRequired,
  sold: PropTypes.number.isRequired,
  leftOver: PropTypes.string.isRequired,
  action: PropTypes.string.isRequired,
  tone: PropTypes.string.isRequired,
};

const LoginPage = () => {
  const theme = useTheme();
  const isWide = useMediaQuery("(min-width: 1000px)");
  const alt = theme.palette.background.alt;
  const divider = theme.palette.divider;

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: isWide ? "minmax(0, 11fr) minmax(0, 9fr)" : "1fr",
        backgroundColor: theme.palette.background.default,
      }}
    >
      {/* hero */}
      <Box className="ww-hero" sx={{ px: isWide ? "7%" : "6%", py: isWide ? 6 : 4, display: "flex", flexDirection: "column" }}>
        <Typography
          fontWeight="bold"
          fontSize="1.15rem"
          letterSpacing="0.14em"
          textTransform="uppercase"
          sx={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
        >
          <span className="ww-live-dot" aria-hidden="true" />
          WareWise
        </Typography>

        <Box className="ww-stagger" sx={{ my: "auto", py: 4 }}>
          <Typography variant="overline" sx={{ color: "rgba(255,255,255,0.7)" }}>
            expiry rescue for groceries, pharmacies &amp; distributors
          </Typography>
          <Typography
            variant="h1"
            fontWeight={800}
            sx={{ fontSize: { xs: 36, md: 54 }, lineHeight: 1.04, mt: 1, maxWidth: 620 }}
          >
            Sell it, move it or give it away{" "}
            <Box
              component="span"
              sx={{
                background: "linear-gradient(90deg, #38d1f1, #b7f5c0)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              before it expires.
            </Box>
          </Typography>
          <Typography sx={{ mt: 2, maxWidth: 560, color: "rgba(255,255,255,0.8)", fontSize: 16 }}>
            WareWise plays every delivery forward against how fast it sells, and tells you which
            units will still be on the shelf when their date runs out, while a markdown, a transfer
            or a donation can still save them.
          </Typography>

          <Box display={isWide ? "grid" : "none"} gap={1.5} mt={4}>
            {SAMPLE_LOTS.map((lot) => (
              <LotCard key={lot.code} {...lot} />
            ))}
          </Box>
        </Box>

        <Box className="ww-glass" sx={{ p: 1.5, maxWidth: 420 }}>
          <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)" }} component="p">
            Try the demo supplier
          </Typography>
          <Typography fontFamily="Space Mono, monospace" fontSize={13}>
            johndoe@example.com · password123
          </Typography>
        </Box>
      </Box>

      {/* sign-in card */}
      <Box display="flex" alignItems="center" justifyContent="center" sx={{ p: isWide ? "3rem" : "1.5rem" }}>
        <Box
          className="ww-stagger"
          sx={{
            width: "100%",
            maxWidth: 520,
            p: isWide ? "2.5rem" : "1.5rem",
            borderRadius: "16px",
            border: `1px solid ${divider}`,
            backgroundColor: alt,
            boxShadow: theme.palette.mode === "dark" ? "none" : "0 24px 60px rgba(15,30,68,0.12)",
          }}
        >
          <Typography variant="overline" color="primary">
            sign in
          </Typography>
          <Typography fontWeight={700} variant="h3" sx={{ mb: "1.5rem" }}>
            Welcome back
          </Typography>
          <Form />
        </Box>
      </Box>
    </Box>
  );
};

export default LoginPage;
