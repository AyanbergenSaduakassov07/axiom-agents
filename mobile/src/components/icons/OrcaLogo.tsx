import Svg, { G, Path, Defs } from 'react-native-svg'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

type Props = {
  size?: number
  color?: string
}

export function OrcaLogo({ size = 24, color: colorProp }: Props) {
  const colors = useMobileColors()
  const color = colorProp ?? colors.textPrimary
  const aspectRatio = 318.6 / 202.67
  const width = size * aspectRatio
  return (
    <Svg width={width} height={size} viewBox="0 0 318.60232 202.66667">
      <Defs />
      <G transform="translate(57.968,0) scale(2.02667)">
        <Path
          d="M 50 14 L 20 86 M 50 14 L 80 86 M 32 62 H 68"
          fill="none"
          stroke={color}
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  )
}
